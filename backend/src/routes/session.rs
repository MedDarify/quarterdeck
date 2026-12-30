//! Signing in, and what every page needs to know.
use crate::auth::{self, Me};
use crate::books;
use crate::core::catalogue::{PRODUCTS, Product};
use crate::core::kinds::{Role, Stage};
use crate::core::quarter::Quarter;
use crate::core::secrets;
use crate::entities::{deals, people, tries};
use crate::error::{self, Api, Body, Result};
use crate::live::{self, News, Tag};
use crate::seed;
use crate::state::App;
use axum::extract::State;
use axum::http::header::SET_COOKIE;
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use chrono::{Duration, NaiveDate, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new()
        .route("/session", post(enter).delete(leave))
        .route("/samples", get(samples))
        .route("/start", get(start))
        .route("/sample", post(start_again))
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Done {
    pub ok: bool,
}
pub const DONE: Json<Done> = Json(Done { ok: true });

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Person {
    pub id: Uuid,
    pub name: String,
    pub title: String,
    pub role: Role,
    pub email: String,
    pub joined_on: NaiveDate,
    /// Has a quota, so is in the report.
    pub sells: bool,
}

impl From<people::Model> for Person {
    fn from(p: people::Model) -> Self {
        Self { id: p.id, name: p.name, title: p.title, role: p.role, email: p.email, joined_on: p.joined_on, sells: p.quota_cents > 0 }
    }
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Term {
    pub starts: NaiveDate,
    pub ends: NaiveDate,
    /// "Q4 2026"
    pub label: String,
    /// "Nov to Jan"
    pub span: String,
}

impl From<Quarter> for Term {
    fn from(q: Quarter) -> Self {
        Self { starts: q.starts, ends: q.ends(), label: q.label(), span: q.span() }
    }
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Step {
    stage: Stage,
    label: &'static str,
    /// Of a hundred deals at this stage, how many are won.
    chance: i64,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Start {
    me: Person,
    company: String,
    today: NaiveDate,
    people: Vec<Person>,
    /// The quarter we are in first, then the ones before it.
    quarters: Vec<Term>,
    stages: Vec<Step>,
    products: &'static [Product],
    /// The company is the sample, so a manager can start it again.
    sample: bool,
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Enter {
    email: String,
    password: String,
}

/// A hash nobody has the password of, so an unknown email takes as long as a known one.
const NOBODY: &str = "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$RdescudvJCsgt3ub+b7dWRWJTmaaJObG1hN0ZmYkF6U";
const MAX_TRIES: u64 = 8;

async fn enter(State(app): State<App>, Body(b): Body<Enter>) -> Result<Response> {
    let email = b.email.trim().to_lowercase();
    let since = Utc::now() - Duration::minutes(5);
    if tries::Entity::find().filter(tries::Column::Email.eq(&email)).filter(tries::Column::At.gt(since)).count(&app.db).await? >= MAX_TRIES
    {
        return Err(error::too_many());
    }
    let person = people::Entity::find().filter(people::Column::Email.eq(&email)).one(&app.db).await?;
    let known = person.as_ref().map_or(NOBODY.to_string(), |p| p.password_hash.clone());
    let good = tokio::task::spawn_blocking(move || secrets::check_password(&b.password, &known)).await.unwrap_or(false);
    let Some(person) = person.filter(|_| good) else {
        tries::ActiveModel { email: Set(email), at: Set(Utc::now()), ..Default::default() }.insert(&app.db).await?;
        return Err(error::field("password", "The email or password is wrong."));
    };
    tries::Entity::delete_many().filter(tries::Column::Email.eq(&email).or(tries::Column::At.lt(since))).exec(&app.db).await?;
    let token = auth::enter(&app.db, person.id).await?;
    Ok(([(SET_COOKIE, auth::cookie(&app, &token))], DONE).into_response())
}

async fn leave(State(app): State<App>, me: Me) -> Result<Response> {
    me.leave(&app.db).await?;
    Ok(([(SET_COOKIE, auth::no_cookie())], DONE).into_response())
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Sample {
    name: String,
    title: String,
    email: String,
    password: String,
}

/// Accounts to look around with. There are none when the server has no sample password.
async fn samples(State(app): State<App>) -> Api<Vec<Sample>> {
    let Some(password) = &app.config.demo_password else { return Ok(Json(vec![])) };
    let people = people::Entity::find()
        .filter(people::Column::Email.like(format!("%{}", seed::DOMAIN)))
        .order_by_asc(people::Column::Role)
        .order_by_asc(people::Column::JoinedOn);
    let people = people.limit(3).all(&app.db).await?;
    Ok(Json(people.into_iter().map(|p| Sample { name: p.name, title: p.title, email: p.email, password: password.clone() }).collect()))
}

async fn start(State(app): State<App>, me: Me) -> Api<Start> {
    let company = books::company(&app.db).await?;
    let first_deal =
        deals::Entity::find().filter(deals::Column::ClosedAt.is_not_null()).order_by_asc(deals::Column::ClosedAt).one(&app.db).await?;
    let first_day = first_deal.and_then(|d| d.closed_at).map_or(books::today(), |t| t.date_naive());
    let year_starts = company.year_starts as u32;
    let mut quarter = Quarter::of(books::today(), year_starts);
    let mut quarters = vec![quarter.into()];
    while quarter.starts > first_day && quarters.len() < 12 {
        quarter = quarter.before(year_starts);
        quarters.push(quarter.into());
    }
    let people = people::Entity::find().order_by_asc(people::Column::Name).all(&app.db).await?;
    Ok(Json(Start {
        me: me.person.into(),
        company: company.name,
        today: books::today(),
        people: people.into_iter().map(Into::into).collect(),
        quarters,
        stages: Stage::ALL.iter().map(|&stage| Step { stage, label: stage.label(), chance: stage.chance() }).collect(),
        products: PRODUCTS,
        sample: app.config.demo_password.is_some(),
    }))
}

/// Throws everything of the sample company away and fills it again. The accounts stay the same, so everybody signs in again.
async fn start_again(State(app): State<App>, me: Me) -> Result<Response> {
    me.must_manage()?;
    let Some(password) = &app.config.demo_password else { return Err(error::bad("This is not the sample company.")) };
    let tx = app.db.begin().await?;
    seed::clear(&tx).await?;
    seed::fill(&tx, password).await?;
    let person = people::Entity::find().filter(people::Column::Email.eq(&me.email)).one(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal, Tag::Lead, Tag::Person, Tag::Notice])).await?;
    let cookie = match person {
        Some(p) => auth::cookie(&app, &auth::enter(&tx, p.id).await?),
        None => auth::no_cookie(),
    };
    tx.commit().await?;
    Ok(([(SET_COOKIE, cookie)], DONE).into_response())
}
