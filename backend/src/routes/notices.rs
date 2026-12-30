//! The bell, and the open line that tells a browser what changed.
use crate::auth::Me;
use crate::entities::notices;
use crate::error::{Api, Result};
use crate::live::News;
use crate::routes::session::{DONE, Done};
use crate::state::App;
use axum::extract::State;
use axum::http::header;
use axum::response::IntoResponse;
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::routing::{get, post};
use axum::{Json, Router};
use chrono::{DateTime, Utc};
use futures_util::stream;
use sea_orm::*;
use serde::Serialize;
use std::convert::Infallible;
use tokio::sync::broadcast::error::RecvError;
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new().route("/notices", get(list)).route("/notices/read", post(read)).route("/live", get(listen))
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Notice {
    id: Uuid,
    at: DateTime<Utc>,
    title: String,
    text: String,
    link: String,
    read: bool,
}

async fn list(State(app): State<App>, me: Me) -> Api<Vec<Notice>> {
    let all = notices::Entity::find()
        .filter(notices::Column::PersonId.eq(me.id))
        .order_by_desc(notices::Column::At)
        .limit(30)
        .all(&app.db)
        .await?;
    Ok(Json(
        all.into_iter()
            .map(|n| Notice { id: n.id, at: n.at, title: n.title, text: n.text, link: n.link, read: n.read_at.is_some() })
            .collect(),
    ))
}

async fn read(State(app): State<App>, me: Me) -> Api<Done> {
    notices::Entity::update_many()
        .col_expr(notices::Column::ReadAt, sea_query::Expr::value(Utc::now()))
        .filter(notices::Column::PersonId.eq(me.id))
        .filter(notices::Column::ReadAt.is_null())
        .exec(&app.db)
        .await?;
    Ok(DONE)
}

/// Is this news for this person?
fn wanted(news: &News, me: Uuid) -> bool {
    news.to.map_or(news.by != me, |to| to == me)
}

async fn listen(State(app): State<App>, me: Me) -> Result<impl IntoResponse> {
    let state = (app.news.subscribe(), app.stopping.clone(), me.id);
    let events = stream::unfold(state, async |(mut news, mut stopping, me)| {
        loop {
            let event = tokio::select! {
                got = news.recv() => match got {
                    Ok(n) if wanted(&n, me) => Event::default().json_data(&n).ok()?,
                    Ok(_) => continue,
                    // Too slow and something was missed: the browser loads everything again.
                    Err(RecvError::Lagged(_)) => Event::default().event("missed").data("some"),
                    Err(RecvError::Closed) => return None,
                },
                _ = stopping.wait_for(|stop| *stop) => return None,
            };
            return Some((Ok::<_, Infallible>(event), (news, stopping, me)));
        }
    });
    // "no-transform" keeps what is between here and the browser from holding the news back.
    Ok(([(header::CACHE_CONTROL, "no-cache, no-transform")], Sse::new(events).keep_alive(KeepAlive::default())))
}
