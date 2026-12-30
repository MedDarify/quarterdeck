//! News for open browsers. A change is sent through PostgreSQL, so it reaches the browsers of every copy of the server,
//! and only when the change is really saved.
use crate::state::App;
use sea_orm::sqlx::postgres::PgListener;
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::time::Duration;
use ts_rs::TS;
use uuid::Uuid;

const CHANNEL: &str = "quarterdeck";

/// The kinds of data in the front end. News says which of them to load again.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
pub enum Tag {
    Deal,
    Lead,
    Person,
    Notice,
}

#[derive(Clone, Debug, Serialize, Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct News {
    pub tags: Vec<Tag>,
    /// Who did it. Their own browser knows already.
    pub by: Uuid,
    /// Only for this person. None is for everybody.
    #[serde(rename = "for")]
    pub to: Option<Uuid>,
    pub title: Option<String>,
    pub text: Option<String>,
    pub link: Option<String>,
}

impl News {
    pub fn changed(by: Uuid, tags: &[Tag]) -> Self {
        Self { tags: tags.to_vec(), by, to: None, title: None, text: None, link: None }
    }
}

/// Sends the news when the transaction is saved. If it is not saved, nobody hears of it.
pub async fn tell(tx: &impl ConnectionTrait, news: &News) -> Result<(), DbErr> {
    let text = serde_json::to_string(news).expect("news is plain data");
    let sql = "SELECT pg_notify($1, $2)";
    tx.execute_raw(Statement::from_sql_and_values(DbBackend::Postgres, sql, [CHANNEL.into(), text.into()])).await?;
    Ok(())
}

/// Listens to the database for as long as the server runs.
pub async fn listen(app: App) {
    loop {
        if let Err(e) = follow(&app).await {
            tracing::warn!(error = %e, "lost the line to the database, trying again");
        }
        tokio::time::sleep(Duration::from_secs(2)).await;
    }
}

async fn follow(app: &App) -> Result<(), sqlx::Error> {
    let mut line = PgListener::connect_with(app.db.get_postgres_connection_pool()).await?;
    line.listen(CHANNEL).await?;
    loop {
        let note = line.recv().await?;
        if let Ok(news) = serde_json::from_str(note.payload()) {
            app.news.send(news).ok(); // it fails only when nobody listens
        }
    }
}
