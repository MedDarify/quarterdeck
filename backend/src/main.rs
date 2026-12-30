mod auth;
mod books;
mod check;
mod config;
mod core;
mod entities;
mod error;
mod live;
mod migrations;
mod paper;
mod routes;
mod seed;
mod state;
#[cfg(test)]
mod tests;

use config::Config;
use sea_orm::{ConnectOptions, ConnectionTrait, Database, DatabaseConnection, DbErr, TransactionTrait};
use sea_orm_migration::MigratorTrait;
use state::App;
use std::time::Duration;
use tokio::signal::unix::{SignalKind, signal};
use tokio::sync::{broadcast, watch};

type Fail = Box<dyn std::error::Error>;

#[tokio::main]
async fn main() -> Result<(), Fail> {
    let words = tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info,sqlx=warn,sea_orm_migration=warn".into());
    tracing_subscriber::fmt().with_env_filter(words).with_ansi(false).init();
    let config = Config::from_env()?;
    let db = connect(&config.database_url).await?;
    prepare(&db, &config).await?;

    let port = config.port;
    let (stop, stopping) = watch::channel(false);
    let app = App { db, config: config.into(), news: broadcast::channel(256).0, stopping };
    tokio::spawn(live::listen(app.clone()));

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    tracing::info!("listening on {}", listener.local_addr()?);
    axum::serve(listener, routes::all(app)).with_graceful_shutdown(asked_to_stop(stop)).await?;
    tracing::info!("stopped");
    Ok(())
}

/// In a cluster the database may start after this server, so it waits for a minute.
async fn connect(url: &str) -> Result<DatabaseConnection, DbErr> {
    let mut options = ConnectOptions::new(url);
    options.max_connections(10).acquire_timeout(Duration::from_secs(5)).sqlx_logging(false);
    for _ in 0..20 {
        match Database::connect(options.clone()).await {
            Ok(db) => return Ok(db),
            Err(e) => tracing::info!(reason = %e, "waiting for the database"),
        }
        tokio::time::sleep(Duration::from_secs(3)).await;
    }
    Database::connect(options).await
}

/// Makes the tables and the sample company. Copies of the server that start together do it one after the other.
async fn prepare(db: &DatabaseConnection, config: &Config) -> Result<(), Fail> {
    let tx = db.begin().await?;
    tx.execute_unprepared("SELECT pg_advisory_xact_lock(5200)").await?;
    migrations::Migrator::up(&tx, None).await?;
    if let Some(password) = &config.demo_password
        && seed::is_empty(&tx).await?
    {
        seed::fill(&tx, password).await?;
        tracing::info!("made the sample company");
    }
    tx.commit().await?;
    Ok(())
}

async fn asked_to_stop(stop: watch::Sender<bool>) {
    let mut term = signal(SignalKind::terminate()).expect("can listen for SIGTERM");
    tokio::select! {
        _ = tokio::signal::ctrl_c() => {}
        _ = term.recv() => {}
    }
    stop.send(true).ok();
}
