//! The figures of one quarter, for everybody or for one person.
use crate::auth::Me;
use crate::books;
use crate::core::report::Report;
use crate::error::{Api, Query};
use crate::state::App;
use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};
use chrono::NaiveDate;
use serde::Deserialize;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new().route("/report", get(report))
}

#[derive(Deserialize)]
pub struct Which {
    pub quarter: Option<NaiveDate>,
    pub who: Option<Uuid>,
}

async fn report(State(app): State<App>, me: Me, Query(w): Query<Which>) -> Api<Report> {
    let (_, mut report) = books::report(&app.db, w.quarter, w.who).await?;
    for p in report.people.iter_mut().filter(|p| !me.may_change(p.id)) {
        p.commission = None; // what others earn is not everybody's business
    }
    Ok(Json(report))
}
