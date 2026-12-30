use axum::Json;
use axum::extract::rejection::{JsonRejection, PathRejection, QueryRejection};
use axum::http::StatusCode;
use axum::http::header::SET_COOKIE;
use axum::response::{IntoResponse, Response};
use sea_orm::{DbErr, SqlErr};
use serde_json::json;

use crate::auth;

/// What the browser gets when something goes wrong. `message` is shown to people.
#[derive(Debug)]
pub struct AppError {
    pub status: StatusCode,
    pub message: String,
    /// The form field the message belongs to.
    pub field: Option<&'static str>,
}

pub type Result<T, E = AppError> = std::result::Result<T, E>;
pub type Api<T> = Result<Json<T>>;

fn new(status: StatusCode, message: impl Into<String>) -> AppError {
    AppError { status, message: message.into(), field: None }
}

pub fn bad(message: impl Into<String>) -> AppError {
    new(StatusCode::BAD_REQUEST, message)
}
pub fn field(field: &'static str, message: impl Into<String>) -> AppError {
    AppError { field: Some(field), ..new(StatusCode::UNPROCESSABLE_ENTITY, message) }
}
pub fn conflict(message: impl Into<String>) -> AppError {
    new(StatusCode::CONFLICT, message)
}
pub fn forbidden() -> AppError {
    new(StatusCode::FORBIDDEN, "Only a manager, or the person it belongs to, can change this.")
}
pub fn only_managers() -> AppError {
    new(StatusCode::FORBIDDEN, "Only a manager can do this.")
}
pub fn signed_out() -> AppError {
    new(StatusCode::UNAUTHORIZED, "Sign in to continue.")
}
pub fn too_many() -> AppError {
    new(StatusCode::TOO_MANY_REQUESTS, "Too many tries. Wait 5 minutes, then try again.")
}
pub fn missing(what: &str) -> AppError {
    new(StatusCode::NOT_FOUND, format!("This {what} doesn't exist. It may have been removed."))
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let answer = (self.status, Json(json!({ "message": self.message, "field": self.field })));
        if self.status == StatusCode::UNAUTHORIZED {
            // The browser forgets a session that is over. The front end shows its front page only without a cookie.
            return ([(SET_COOKIE, auth::no_cookie())], answer).into_response();
        }
        answer.into_response()
    }
}

impl From<DbErr> for AppError {
    fn from(e: DbErr) -> Self {
        if let Some(SqlErr::UniqueConstraintViolation(_)) = e.sql_err() {
            return conflict("Something with this name or number already exists.");
        }
        tracing::error!(error = %e, "database error");
        new(StatusCode::INTERNAL_SERVER_ERROR, "Something broke on our side. Try again in a moment.")
    }
}
impl From<JsonRejection> for AppError {
    fn from(e: JsonRejection) -> Self {
        bad(e.body_text())
    }
}
impl From<PathRejection> for AppError {
    fn from(_: PathRejection) -> Self {
        missing("page")
    }
}
impl From<QueryRejection> for AppError {
    fn from(e: QueryRejection) -> Self {
        bad(e.body_text())
    }
}

/// Like axum's own, but a bad body answers in our error format.
#[derive(axum::extract::FromRequest)]
#[from_request(via(axum::Json), rejection(AppError))]
pub struct Body<T>(pub T);

/// A part of the address, such as an id.
#[derive(axum::extract::FromRequestParts)]
#[from_request(via(axum::extract::Path), rejection(AppError))]
pub struct Path<T>(pub T);

#[derive(axum::extract::FromRequestParts)]
#[from_request(via(axum::extract::Query), rejection(AppError))]
pub struct Query<T>(pub T);
