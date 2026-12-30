//! Reads what the figures are made of: the company, its quarters, the people and their deals.
use crate::core::commission::Plan;
use crate::core::kinds::Stage;
use crate::core::quarter::Quarter;
use crate::core::report::{self, Report, Sale, Seller};
use crate::entities::{company, deals, people, quotas};
use crate::error::{self, Result};
use chrono::{DateTime, NaiveDate, NaiveTime, Utc};
use sea_orm::*;
use std::collections::HashMap;
use uuid::Uuid;

pub fn today() -> NaiveDate {
    Utc::now().date_naive()
}

pub fn midnight(day: NaiveDate) -> DateTime<Utc> {
    day.and_time(NaiveTime::MIN).and_utc()
}

pub async fn company(db: &impl ConnectionTrait) -> Result<company::Model> {
    company::Entity::find_by_id(1).one(db).await?.ok_or_else(|| error::missing("company"))
}

/// The quarter that was asked for, or the one we are in, and the four before it, the latest first.
pub async fn quarters(db: &impl ConnectionTrait, starts: Option<NaiveDate>) -> Result<(Quarter, Vec<Quarter>)> {
    let first = company(db).await?.year_starts as u32;
    let quarter = match starts {
        Some(day) => Quarter::starting(day, first).ok_or_else(|| error::bad("No quarter starts on this day."))?,
        None => Quarter::of(today(), first),
    };
    Ok((quarter, std::iter::successors(Some(quarter), |q| Some(q.before(first))).skip(1).take(4).collect()))
}

pub async fn plan(db: &impl ConnectionTrait, person: &people::Model, quarter: Quarter) -> Result<Plan> {
    let agreed = quotas::Entity::find_by_id((person.id, quarter.starts)).one(db).await?;
    Ok(Plan { quota: agreed.map_or(person.quota_cents, |q| q.cents), rate_bp: person.rate_bp, extra_bp: person.extra_bp })
}

/// Everybody who sells, or one of them, with what they agreed to sell in this quarter.
pub async fn sellers(db: &impl ConnectionTrait, quarter: Quarter, who: Option<Uuid>) -> Result<Vec<Seller>> {
    let agreed: HashMap<Uuid, i64> = quotas::Entity::find()
        .filter(quotas::Column::StartsOn.eq(quarter.starts))
        .all(db)
        .await?
        .into_iter()
        .map(|q| (q.person_id, q.cents))
        .collect();
    let people = people::Entity::find()
        .filter(people::Column::QuotaCents.gt(0))
        .filter(people::Column::JoinedOn.lte(quarter.ends()))
        .apply_if(who, |find, id| find.filter(people::Column::Id.eq(id)))
        .order_by_asc(people::Column::Name)
        .all(db)
        .await?;
    let sellers = people.iter().map(|p| Seller {
        id: p.id,
        plan: Plan { quota: agreed.get(&p.id).copied().unwrap_or(p.quota_cents), rate_bp: p.rate_bp, extra_bp: p.extra_bp },
    });
    Ok(sellers.collect())
}

pub fn sale(d: &deals::Model) -> Sale {
    Sale {
        id: d.id,
        name: d.name.clone(),
        owner: d.owner_id,
        segment: d.segment,
        stage: d.stage,
        cents: d.cents,
        made_on: d.made_at.date_naive(),
        closes_on: d.closes_on,
        closed_on: d.closed_at.map(|t| t.date_naive()),
    }
}

pub async fn report(db: &impl ConnectionTrait, starts: Option<NaiveDate>, who: Option<Uuid>) -> Result<(Quarter, Report)> {
    let (quarter, earlier) = quarters(db, starts).await?;
    let oldest = earlier.last().unwrap_or(&quarter).starts;
    let sellers = sellers(db, quarter, who).await?;
    if who.is_some() && sellers.is_empty() {
        return Err(error::missing("person"));
    }
    let sales = deals::Entity::find()
        .filter(
            Condition::any()
                .add(deals::Column::Stage.is_in(Stage::OPEN))
                .add(deals::Column::ClosedAt.gte(midnight(oldest)).and(deals::Column::ClosedAt.lt(midnight(quarter.after())))),
        )
        .all(db)
        .await?;
    let sales: Vec<Sale> = sales.iter().map(sale).collect();
    Ok((quarter, report::build(quarter, &earlier, today(), &sellers, &sales)))
}
