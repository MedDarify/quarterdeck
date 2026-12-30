use crate::config::Config;
use crate::live::News;
use sea_orm::DatabaseConnection;
use std::sync::Arc;
use tokio::sync::{broadcast, watch};

#[derive(Clone)]
pub struct App {
    pub db: DatabaseConnection,
    pub config: Arc<Config>,
    /// What just happened, for every browser that listens.
    pub news: broadcast::Sender<News>,
    /// Turns true when the server is asked to stop, so open lines are closed.
    pub stopping: watch::Receiver<bool>,
}
