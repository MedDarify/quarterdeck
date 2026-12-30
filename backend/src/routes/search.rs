//! One box that finds deals, leads and people.
use crate::auth::Me;
use crate::core::money::usd;
use crate::entities::{deals, leads, people};
use crate::error::{Api, Query};
use crate::state::App;
use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};
use sea_orm::sea_query::{Expr, extension::postgres::PgExpr};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

pub fn routes() -> Router<App> {
    Router::new().route("/search", get(search))
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Hit {
    title: String,
    text: String,
    link: String,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Hits {
    deals: Vec<Hit>,
    leads: Vec<Hit>,
    people: Vec<Hit>,
}

#[derive(Deserialize)]
struct Words {
    #[serde(default)]
    q: String,
}

fn any(words: &str, columns: &[&str]) -> Condition {
    // The signs % and _ mean "anything" to the database, so they are taken as plain letters.
    let like = format!("%{}%", words.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_"));
    columns.iter().fold(Condition::any(), |all, c| all.add(Expr::cust(String::from(*c)).ilike(&like)))
}

async fn search(State(app): State<App>, _: Me, Query(w): Query<Words>) -> Api<Hits> {
    let q: String = w.q.trim().chars().take(60).collect();
    if q.is_empty() {
        return Ok(Json(Hits { deals: vec![], leads: vec![], people: vec![] }));
    }
    let deals = deals::Entity::find()
        .filter(any(&q, &["name", "contact", "city", "number::text"]))
        .order_by_desc(Expr::cust("closed_at IS NULL"))
        .order_by_desc(deals::Column::TouchedAt)
        .limit(7);
    let leads = leads::Entity::find()
        .filter(any(&q, &["company", "contact", "city"]))
        .filter(leads::Column::DealId.is_null())
        .order_by_desc(leads::Column::MadeAt)
        .limit(5);
    let people = people::Entity::find().filter(any(&q, &["name", "title"])).order_by_asc(people::Column::Name).limit(4);
    let (deals, leads, people) = tokio::try_join!(deals.all(&app.db), leads.all(&app.db), people.all(&app.db))?;
    Ok(Json(Hits {
        deals: deals
            .into_iter()
            .map(|d| Hit {
                title: d.name,
                text: format!("{}, {}, {}", d.stage.label(), usd(d.cents), d.contact),
                link: format!("/pipeline?deal={}", d.id),
            })
            .collect(),
        leads: leads
            .into_iter()
            .map(|l| Hit { title: l.company, text: format!("{}, {}", l.contact, l.city), link: format!("/leads?lead={}", l.id) })
            .collect(),
        people: people.into_iter().map(|p| Hit { title: p.name, text: p.title, link: format!("/team?who={}", p.id) }).collect(),
    }))
}
