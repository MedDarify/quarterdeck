//! The people who sell: what they did, what they agreed to, and what they earn.
use crate::auth::Me;
use crate::books;
use crate::check;
use crate::core::kinds::{DoingKind, Role, Stage};
use crate::core::money::usd;
use crate::core::secrets;
use crate::entities::{deals, doings, people, quotas};
use crate::error::{self, Api, Body, Path, Query, Result};
use crate::live::{self, News, Tag};
use crate::routes::deals::notify;
use crate::routes::report::Which;
use crate::routes::session::{DONE, Done, Term};
use crate::state::App;
use axum::extract::State;
use axum::routing::{get, post, put};
use axum::{Json, Router};
use chrono::{Datelike, NaiveDate};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;
use uuid::Uuid;

/// From $1,000 to $100,000,000.
const QUOTAS: std::ops::RangeInclusive<i64> = 100_000..=10_000_000_000;

pub fn routes() -> Router<App> {
    Router::new()
        .route("/people", post(add))
        .route("/people/work", get(work))
        .route("/people/{id}/quota", put(agree))
        .route("/people/{id}/statement", get(statement_page))
}

/// What a person did in the quarter, besides selling.
#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Work {
    id: Uuid,
    calls: i64,
    meetings: i64,
    emails: i64,
    /// Calls, meetings and emails on each day of the week, from Monday.
    days: [i64; 7],
}

async fn work(State(app): State<App>, _: Me, Query(w): Query<Which>) -> Api<Vec<Work>> {
    let (quarter, _) = books::quarters(&app.db, w.quarter).await?;
    let sellers = books::sellers(&app.db, quarter, None).await?;
    let done = doings::Entity::find()
        .filter(doings::Column::At.gte(books::midnight(quarter.starts)))
        .filter(doings::Column::At.lt(books::midnight(quarter.after())))
        .filter(doings::Column::Kind.is_in([DoingKind::Call, DoingKind::Meeting, DoingKind::Email]))
        .all(&app.db)
        .await?;
    let rows = sellers.iter().map(|p| {
        let mine: Vec<_> = done.iter().filter(|d| d.person_id == p.id).collect();
        let count = |kind| mine.iter().filter(|d| d.kind == kind).count() as i64;
        let mut days = [0; 7];
        for d in &mine {
            days[d.at.weekday().num_days_from_monday() as usize] += 1;
        }
        Work { id: p.id, calls: count(DoingKind::Call), meetings: count(DoingKind::Meeting), emails: count(DoingKind::Email), days }
    });
    Ok(Json(rows.collect()))
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Quota {
    quarter: NaiveDate,
    cents: i64,
}

async fn agree(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<Quota>) -> Api<Done> {
    me.must_manage()?;
    if !QUOTAS.contains(&b.cents) {
        return Err(error::field("cents", "Enter an amount between $1,000 and $100,000,000."));
    }
    let tx = app.db.begin().await?;
    let person = people::Entity::find_by_id(id).one(&tx).await?.filter(|p| p.quota_cents > 0).ok_or_else(|| error::missing("person"))?;
    let (quarter, _) = books::quarters(&tx, Some(b.quarter)).await?;
    if quarter.ends() < books::today() {
        return Err(error::conflict("This quarter is over. Its quotas stay as they are."));
    }
    let row = quotas::ActiveModel { person_id: Set(id), starts_on: Set(quarter.starts), cents: Set(b.cents) };
    let again = sea_query::OnConflict::columns([quotas::Column::PersonId, quotas::Column::StartsOn])
        .update_column(quotas::Column::Cents)
        .to_owned();
    quotas::Entity::insert(row).on_conflict(again).exec_without_returning(&tx).await?;
    notify(&tx, me.id, [person.id], &format!("Your quota for {}", quarter.label()), &usd(b.cents), &format!("/team?who={id}")).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Person])).await?;
    tx.commit().await?;
    Ok(DONE)
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Earned {
    pub deal_id: Uuid,
    pub number: i32,
    pub name: String,
    pub on: NaiveDate,
    pub cents: i64,
    /// Everything sold up to and with this deal.
    pub total: i64,
    pub commission: i64,
    /// A part of it, or all of it, is above the quota.
    pub above: bool,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Statement {
    pub id: Uuid,
    pub name: String,
    pub quarter: Term,
    pub quota: i64,
    pub rate_bp: i32,
    pub extra_bp: i32,
    pub deals: Vec<Earned>,
    pub booked: i64,
    pub commission: i64,
}

pub async fn statement(db: &impl ConnectionTrait, me: &Me, id: Uuid, starts: Option<NaiveDate>) -> Result<Statement> {
    me.must_own(id)?;
    let person = people::Entity::find_by_id(id).one(db).await?.filter(|p| p.quota_cents > 0).ok_or_else(|| error::missing("person"))?;
    let (quarter, _) = books::quarters(db, starts).await?;
    let plan = books::plan(db, &person, quarter).await?;
    let won = deals::Entity::find()
        .filter(deals::Column::OwnerId.eq(id))
        .filter(deals::Column::Stage.eq(Stage::Won))
        .filter(deals::Column::ClosedAt.gte(books::midnight(quarter.starts)))
        .filter(deals::Column::ClosedAt.lt(books::midnight(quarter.after())))
        .order_by_asc(deals::Column::ClosedAt)
        .order_by_asc(deals::Column::Id)
        .all(db)
        .await?;
    let commissions = plan.each(won.iter().map(|d| d.cents));
    let mut booked = 0;
    let deals: Vec<Earned> = won
        .into_iter()
        .zip(commissions)
        .map(|(d, commission)| {
            booked += d.cents;
            let on = d.closed_at.unwrap_or_default().date_naive();
            Earned {
                deal_id: d.id,
                number: d.number,
                name: d.name,
                on,
                cents: d.cents,
                total: booked,
                commission,
                above: booked > plan.quota,
            }
        })
        .collect();
    Ok(Statement {
        id,
        name: person.name,
        quarter: quarter.into(),
        quota: plan.quota,
        rate_bp: plan.rate_bp,
        extra_bp: plan.extra_bp,
        commission: plan.earned(booked),
        deals,
        booked,
    })
}

async fn statement_page(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Query(w): Query<Which>) -> Api<Statement> {
    statement(&app.db, &me, id, w.quarter).await.map(Json)
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct NewPerson {
    name: String,
    email: String,
    title: String,
    /// What they should sell in a quarter.
    quota: i64,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
struct FirstPassword {
    email: String,
    /// Shown one time. Only the hash of it is stored.
    password: String,
}

async fn add(State(app): State<App>, me: Me, Body(b): Body<NewPerson>) -> Api<FirstPassword> {
    me.must_manage()?;
    let name = check::text(&b.name, "name", "a name", 80)?;
    let email = check::email(&b.email)?;
    let title = check::text(&b.title, "title", "what they do", 80)?;
    if !QUOTAS.contains(&b.quota) {
        return Err(error::field("quota", "Enter an amount between $1,000 and $100,000,000."));
    }
    let password = secrets::token().0[..14].to_string();
    let plain = password.clone();
    let password_hash = tokio::task::spawn_blocking(move || secrets::hash_password(&plain)).await.expect("hashing does not panic");
    let person = people::ActiveModel {
        id: Set(Uuid::new_v4()),
        name: Set(name),
        email: Set(email.clone()),
        password_hash: Set(password_hash),
        role: Set(Role::Rep),
        title: Set(title),
        rate_bp: Set(600),
        extra_bp: Set(900),
        quota_cents: Set(b.quota),
        joined_on: Set(books::today()),
    };
    let tx = app.db.begin().await?;
    person.insert(&tx).await.map_err(|e| match e.sql_err() {
        Some(SqlErr::UniqueConstraintViolation(_)) => error::field("email", "This email has an account already."),
        _ => e.into(),
    })?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Person])).await?;
    tx.commit().await?;
    Ok(Json(FirstPassword { email, password }))
}
