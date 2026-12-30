//! The web side. Each file is one part of the app.
use crate::error;
use crate::state::App;
use axum::Router;
use axum::extract::State;
use axum::http::{HeaderValue, header};
use axum::routing::get;
use sea_orm::ConnectionTrait;
use tower_http::trace::TraceLayer;

pub mod deals;
pub mod leads;
mod notices;
mod papers;
mod report;
mod search;
pub mod session;
mod team;

pub fn all(app: App) -> Router {
    let api = Router::new()
        // Kubernetes asks both: is it alive, and may people be sent here?
        .route("/health", get(|| async { "ok" }))
        .route("/ready", get(ready))
        .merge(session::routes())
        .merge(report::routes())
        .merge(leads::routes())
        .merge(deals::routes())
        .merge(team::routes())
        .merge(papers::routes())
        .merge(search::routes())
        .merge(notices::routes())
        .fallback(|| async { error::missing("page") })
        .layer(axum::middleware::map_response(async |mut answer: axum::response::Response| {
            answer.headers_mut().entry(header::CACHE_CONTROL).or_insert(HeaderValue::from_static("no-store"));
            answer
        }));
    Router::new().nest("/api", api).layer(TraceLayer::new_for_http()).with_state(app)
}

async fn ready(State(app): State<App>) -> error::Result<&'static str> {
    app.db.execute_unprepared("SELECT 1").await?;
    Ok("ready")
}
