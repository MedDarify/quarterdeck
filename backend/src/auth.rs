//! Who is calling. `Me` is an extractor, so a route that asks for it cannot be reached without signing in.
use crate::core::{kinds::Role, secrets};
use crate::entities::{people, sessions};
use crate::error::{self, AppError, Result};
use crate::state::App;
use axum::extract::FromRequestParts;
use axum::http::{header, request::Parts};
use chrono::{Duration, Utc};
use sea_orm::*;
use std::ops::Deref;
use uuid::Uuid;

const COOKIE: &str = "quarterdeck";
const DAYS: i64 = 14;

pub struct Me {
    pub person: people::Model,
    token_hash: String,
}

impl Deref for Me {
    type Target = people::Model;
    fn deref(&self) -> &people::Model {
        &self.person
    }
}

impl Me {
    pub fn manager(&self) -> bool {
        self.role == Role::Manager
    }

    pub fn must_manage(&self) -> Result<()> {
        if self.manager() { Ok(()) } else { Err(error::only_managers()) }
    }

    /// A rep may change what is theirs, a manager everything.
    pub fn may_change(&self, owner: Uuid) -> bool {
        self.manager() || owner == self.id
    }

    pub fn must_own(&self, owner: Uuid) -> Result<()> {
        if self.may_change(owner) { Ok(()) } else { Err(error::forbidden()) }
    }

    pub async fn leave(&self, db: &impl ConnectionTrait) -> Result<()> {
        sessions::Entity::delete_by_id(&self.token_hash).exec(db).await?;
        Ok(())
    }
}

pub fn cookie(app: &App, token: &str) -> String {
    let secure = if app.config.cookie_secure { "; Secure" } else { "" };
    format!("{COOKIE}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={}{secure}", DAYS * 86_400)
}

pub fn no_cookie() -> String {
    format!("{COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
}

/// Saves a new session and returns the token for the cookie.
pub async fn enter(db: &impl ConnectionTrait, person_id: Uuid) -> Result<String> {
    let (token, token_hash) = secrets::token();
    let now = Utc::now();
    sessions::Entity::delete_many().filter(sessions::Column::ExpiresAt.lt(now)).exec(db).await?;
    sessions::ActiveModel { token_hash: Set(token_hash), person_id: Set(person_id), expires_at: Set(now + Duration::days(DAYS)) }
        .insert(db)
        .await?;
    Ok(token)
}

fn session_token(parts: &Parts) -> Option<&str> {
    let cookies = parts.headers.get_all(header::COOKIE).iter().filter_map(|v| v.to_str().ok());
    cookies.flat_map(|v| v.split(';')).find_map(|c| c.trim().strip_prefix(COOKIE)?.strip_prefix('='))
}

impl FromRequestParts<App> for Me {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, app: &App) -> Result<Self> {
        let token_hash = secrets::hash_token(session_token(parts).ok_or_else(error::signed_out)?);
        let session = sessions::Entity::find_by_id(&token_hash).filter(sessions::Column::ExpiresAt.gt(Utc::now())).one(&app.db).await?;
        let session = session.ok_or_else(error::signed_out)?;
        let person = people::Entity::find_by_id(session.person_id).one(&app.db).await?.ok_or_else(error::signed_out)?;
        Ok(Self { person, token_hash })
    }
}
