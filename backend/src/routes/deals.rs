//! The pipeline: open deals, their lines, and their way from the first talk to the end.
use crate::auth::Me;
use crate::books::{self, today};
use crate::check;
use crate::core::kinds::{DoingKind, LeadStatus, Segment, Source, Stage};
use crate::core::money::{self, usd};
use crate::entities::{deal_lines, deals, doings, leads, notices, people, watches};
use crate::error::{self, Api, Body, Path, Query, Result};
use crate::live::{self, News, Tag};
use crate::routes::report::Which;
use crate::state::App;
use axum::extract::State;
use axum::routing::{get, post, put};
use axum::{Json, Router};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new()
        .route("/deals", get(list).post(add))
        .route("/deals/{id}", get(page).put(change))
        .route("/deals/{id}/stage", post(move_to))
        .route("/deals/{id}/doings", post(log))
        .route("/deals/{id}/watch", put(watch))
}

#[derive(Clone, Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Deal {
    pub id: Uuid,
    pub number: i32,
    pub name: String,
    pub contact: String,
    pub contact_role: String,
    pub email: String,
    pub city: String,
    pub segment: Segment,
    pub source: Source,
    pub owner_id: Uuid,
    pub stage: Stage,
    pub cents: i64,
    /// The part the forecast counts on.
    pub weighted: i64,
    pub discount_bp: i32,
    pub closes_on: NaiveDate,
    pub closed_on: Option<NaiveDate>,
    pub lost_why: Option<String>,
    pub next_step: String,
    pub next_on: Option<NaiveDate>,
    pub made_on: NaiveDate,
    /// Days since somebody did something.
    pub quiet: i64,
    /// Open, and the closing date is over.
    pub late: bool,
    pub watching: bool,
}

pub fn deal(d: deals::Model, watched: &HashSet<Uuid>) -> Deal {
    Deal {
        weighted: d.stage.weighted(d.cents),
        closed_on: d.closed_at.map(|t| t.date_naive()),
        made_on: d.made_at.date_naive(),
        quiet: if d.stage.open() { (Utc::now() - d.touched_at).num_days() } else { 0 },
        late: d.stage.open() && d.closes_on < today(),
        watching: watched.contains(&d.id),
        id: d.id,
        number: d.number,
        name: d.name,
        contact: d.contact,
        contact_role: d.contact_role,
        email: d.email,
        city: d.city,
        segment: d.segment,
        source: d.source,
        owner_id: d.owner_id,
        stage: d.stage,
        cents: d.cents,
        discount_bp: d.discount_bp,
        closes_on: d.closes_on,
        lost_why: d.lost_why,
        next_step: d.next_step,
        next_on: d.next_on,
    }
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Doing {
    pub id: Uuid,
    pub at: DateTime<Utc>,
    pub person_id: Uuid,
    pub kind: DoingKind,
    pub text: String,
}

impl From<doings::Model> for Doing {
    fn from(d: doings::Model) -> Self {
        Self { id: d.id, at: d.at, person_id: d.person_id, kind: d.kind, text: d.text }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Line {
    pub name: String,
    pub qty: i32,
    /// The price of one, in cents.
    pub cents: i64,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct DealPage {
    deal: Deal,
    lines: Vec<Line>,
    doings: Vec<Doing>,
    /// This person may change it.
    may_change: bool,
}

async fn watched(db: &impl ConnectionTrait, me: Uuid) -> Result<HashSet<Uuid>> {
    Ok(watches::Entity::find().filter(watches::Column::PersonId.eq(me)).all(db).await?.into_iter().map(|w| w.deal_id).collect())
}

/// All open deals, and those that were won or lost in the quarter.
async fn list(State(app): State<App>, me: Me, Query(w): Query<Which>) -> Api<Vec<Deal>> {
    let (quarter, _) = books::quarters(&app.db, w.quarter).await?;
    let closed =
        deals::Column::ClosedAt.gte(books::midnight(quarter.starts)).and(deals::Column::ClosedAt.lt(books::midnight(quarter.after())));
    let found = deals::Entity::find()
        .filter(Condition::any().add(deals::Column::Stage.is_in(Stage::OPEN)).add(closed))
        .apply_if(w.who, |find, who| find.filter(deals::Column::OwnerId.eq(who)))
        .order_by_asc(deals::Column::ClosesOn)
        .order_by_asc(deals::Column::Number)
        .all(&app.db)
        .await?;
    let watched = watched(&app.db, me.id).await?;
    Ok(Json(found.into_iter().map(|d| deal(d, &watched)).collect()))
}

async fn show(db: &impl ConnectionTrait, me: &Me, id: Uuid) -> Api<DealPage> {
    let d = deals::Entity::find_by_id(id).one(db).await?.ok_or_else(|| error::missing("deal"))?;
    let lines =
        deal_lines::Entity::find().filter(deal_lines::Column::DealId.eq(id)).order_by_asc(deal_lines::Column::Place).all(db).await?;
    let doings = doings::Entity::find().filter(doings::Column::DealId.eq(id)).order_by_desc(doings::Column::At).limit(60).all(db).await?;
    Ok(Json(DealPage {
        may_change: me.may_change(d.owner_id),
        deal: deal(d, &watched(db, me.id).await?),
        lines: lines.into_iter().map(|l| Line { name: l.name, qty: l.qty, cents: l.unit_cents }).collect(),
        doings: doings.into_iter().map(Into::into).collect(),
    }))
}

async fn page(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<DealPage> {
    show(&app.db, &me, id).await
}

/// Takes a deal for changing. A second change of the same deal waits until this one is saved.
async fn take(tx: &DatabaseTransaction, me: &Me, id: Uuid) -> Result<deals::Model> {
    let d = deals::Entity::find_by_id(id).lock_exclusive().one(tx).await?.ok_or_else(|| error::missing("deal"))?;
    me.must_own(d.owner_id)?;
    Ok(d)
}

async fn write_down(tx: &impl ConnectionTrait, me: &Me, deal: Uuid, kind: DoingKind, text: String) -> Result<()> {
    let doing = doings::ActiveModel {
        id: Set(Uuid::new_v4()),
        at: Set(Utc::now()),
        person_id: Set(me.id),
        deal_id: Set(Some(deal)),
        lead_id: Set(None),
        kind: Set(kind),
        text: Set(text),
    };
    doing.insert(tx).await?;
    Ok(())
}

/// Puts something under the bell of these people, and tells their browsers.
pub async fn notify(
    tx: &impl ConnectionTrait,
    by: Uuid,
    to: impl IntoIterator<Item = Uuid>,
    title: &str,
    text: &str,
    link: &str,
) -> Result<()> {
    for person in to.into_iter().filter(|&p| p != by) {
        let notice = notices::ActiveModel {
            id: Set(Uuid::new_v4()),
            person_id: Set(person),
            at: Set(Utc::now()),
            title: Set(title.into()),
            text: Set(text.into()),
            link: Set(link.into()),
            read_at: Set(None),
        };
        notice.insert(tx).await?;
        let news = News {
            tags: vec![Tag::Notice],
            by,
            to: Some(person),
            title: Some(title.into()),
            text: Some(text.into()),
            link: Some(link.into()),
        };
        live::tell(tx, &news).await?;
    }
    Ok(())
}

async fn watchers(tx: &impl ConnectionTrait, deal: Uuid) -> Result<HashSet<Uuid>> {
    Ok(watches::Entity::find().filter(watches::Column::DealId.eq(deal)).all(tx).await?.into_iter().map(|w| w.person_id).collect())
}

pub fn check_lines(lines: &[Line]) -> Result<()> {
    if lines.is_empty() {
        return Err(error::field("lines", "Add at least one product or job."));
    }
    if lines.len() > 20 {
        return Err(error::field("lines", "Use up to 20 lines."));
    }
    for l in lines {
        check::text(&l.name, "lines", "a name for every line", 80)?;
        if !(1..=10_000).contains(&l.qty) || !(0..=100_000_000).contains(&l.cents) {
            return Err(error::field("lines", format!("Check the number and the price of \"{}\".", l.name.trim())));
        }
    }
    Ok(())
}

fn check_discount(bp: i32, me: &Me) -> Result<()> {
    // A rep can give ten percent alone.
    let most = if me.manager() { 3_000 } else { 1_000 };
    if (0..=most).contains(&bp) {
        Ok(())
    } else {
        Err(error::field("discountBp", format!("You can give up to {}%. Ask your manager for more.", most / 100)))
    }
}

fn check_closes(day: NaiveDate) -> Result<()> {
    if day < today() {
        return Err(error::field("closesOn", "Pick today or a later day."));
    }
    if day > today() + Duration::days(730) {
        return Err(error::field("closesOn", "Pick a day in the next two years."));
    }
    Ok(())
}

async fn save_lines(tx: &impl ConnectionTrait, deal: Uuid, lines: &[Line]) -> Result<()> {
    deal_lines::Entity::delete_many().filter(deal_lines::Column::DealId.eq(deal)).exec(tx).await?;
    let rows = lines.iter().enumerate().map(|(place, l)| deal_lines::ActiveModel {
        id: Set(Uuid::new_v4()),
        deal_id: Set(deal),
        place: Set(place as i32),
        name: Set(l.name.trim().into()),
        qty: Set(l.qty),
        unit_cents: Set(l.cents),
    });
    deal_lines::Entity::insert_many(rows).exec_without_returning(tx).await?;
    Ok(())
}

fn sum(lines: &[Line], discount_bp: i32) -> i64 {
    money::total(lines.iter().map(|l| (l.qty, l.cents)), discount_bp)
}

pub async fn seller(db: &impl ConnectionTrait, id: Uuid) -> Result<people::Model> {
    let person = people::Entity::find_by_id(id).one(db).await?.filter(|p| p.quota_cents > 0);
    person.ok_or_else(|| error::field("ownerId", "Pick somebody who sells."))
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct NewDeal {
    /// The lead it comes from, if there is one.
    lead_id: Option<Uuid>,
    name: String,
    contact: String,
    contact_role: String,
    email: String,
    city: String,
    segment: Segment,
    source: Source,
    owner_id: Uuid,
    closes_on: NaiveDate,
    discount_bp: i32,
    lines: Vec<Line>,
}

async fn add(State(app): State<App>, me: Me, Body(b): Body<NewDeal>) -> Api<DealPage> {
    let name = check::text(&b.name, "name", "the name of the customer", 80)?;
    let contact = check::text(&b.contact, "contact", "the name of a person", 80)?;
    let contact_role = check::maybe(&b.contact_role, "contactRole", 80)?;
    let email = check::email(&b.email)?;
    let city = check::text(&b.city, "city", "a town", 60)?;
    check_closes(b.closes_on)?;
    check_discount(b.discount_bp, &me)?;
    check_lines(&b.lines)?;
    me.must_own(b.owner_id)?;
    let tx = app.db.begin().await?;
    let owner = seller(&tx, b.owner_id).await?;
    let row = Statement::from_string(DbBackend::Postgres, "SELECT nextval('deal_numbers')::int AS n");
    let number: i32 = tx.query_one_raw(row).await?.ok_or_else(|| error::missing("number"))?.try_get("", "n")?;
    let now = Utc::now();
    let cents = sum(&b.lines, b.discount_bp);
    let d = deals::ActiveModel {
        id: Set(Uuid::new_v4()),
        number: Set(number),
        name: Set(name.clone()),
        contact: Set(contact),
        contact_role: Set(contact_role),
        email: Set(email),
        city: Set(city),
        segment: Set(b.segment),
        source: Set(b.source),
        owner_id: Set(owner.id),
        stage: Set(Stage::Talk),
        cents: Set(cents),
        discount_bp: Set(b.discount_bp),
        closes_on: Set(b.closes_on),
        closed_at: Set(None),
        lost_why: Set(None),
        next_step: Set(String::new()),
        next_on: Set(None),
        made_at: Set(now),
        touched_at: Set(now),
    };
    let d = d.insert(&tx).await?;
    save_lines(&tx, d.id, &b.lines).await?;
    let mut tags = vec![Tag::Deal];
    if let Some(id) = b.lead_id {
        let lead = leads::Entity::find_by_id(id).lock_exclusive().one(&tx).await?.ok_or_else(|| error::missing("lead"))?;
        if lead.deal_id.is_some() {
            return Err(error::conflict("This lead has become a deal already."));
        }
        me.must_own(lead.owner_id.unwrap_or(me.id))?;
        let mut lead = lead.into_active_model();
        (lead.deal_id, lead.status, lead.owner_id, lead.touched_at) =
            (Set(Some(d.id)), Set(LeadStatus::Deal), Set(Some(owner.id)), Set(Some(now)));
        lead.update(&tx).await?;
        // What was said with the lead belongs to the deal now.
        doings::Entity::update_many()
            .col_expr(doings::Column::DealId, sea_query::Expr::value(d.id))
            .filter(doings::Column::LeadId.eq(id))
            .exec(&tx)
            .await?;
        tags.push(Tag::Lead);
    }
    write_down(&tx, &me, d.id, DoingKind::Move, format!("Opened the deal at {}", usd(cents))).await?;
    notify(&tx, me.id, [owner.id], "A new deal for you", &format!("{name}, {}", usd(cents)), &format!("/pipeline?deal={}", d.id)).await?;
    live::tell(&tx, &News::changed(me.id, &tags)).await?;
    tx.commit().await?;
    show(&app.db, &me, d.id).await
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct NextStep {
    text: String,
    on: Option<NaiveDate>,
}

/// Only what is given is changed.
#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts", optional_fields)]
struct ChangeDeal {
    closes_on: Option<NaiveDate>,
    next: Option<NextStep>,
    discount_bp: Option<i32>,
    lines: Option<Vec<Line>>,
    owner_id: Option<Uuid>,
}

async fn change(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<ChangeDeal>) -> Api<DealPage> {
    let tx = app.db.begin().await?;
    let was = take(&tx, &me, id).await?;
    if !was.stage.open() {
        return Err(error::conflict("This deal is closed. A manager can open it again."));
    }
    let mut now = was.clone().into_active_model();
    let mut said = Vec::new();
    if let Some(day) = b.closes_on.filter(|&d| d != was.closes_on) {
        check_closes(day)?;
        now.closes_on = Set(day);
        said.push(format!("Closing date moved from {} to {}", was.closes_on.format("%-d %b"), day.format("%-d %b")));
    }
    if let Some(next) = &b.next {
        let text = check::maybe(&next.text, "next", 140)?;
        if text != was.next_step && !text.is_empty() {
            said.push(format!("Next: {text}"));
        } else if text.is_empty() && !was.next_step.is_empty() {
            said.push(format!("Done: {}", was.next_step));
        }
        now.next_on = Set(next.on.filter(|_| !text.is_empty()));
        now.next_step = Set(text);
    }
    if b.lines.is_some() || b.discount_bp.is_some_and(|bp| bp != was.discount_bp) {
        let discount = b.discount_bp.unwrap_or(was.discount_bp);
        if discount != was.discount_bp {
            check_discount(discount, &me)?;
        }
        let lines = match b.lines {
            Some(lines) => {
                check_lines(&lines)?;
                save_lines(&tx, id, &lines).await?;
                lines
            }
            None => {
                let lines = deal_lines::Entity::find().filter(deal_lines::Column::DealId.eq(id)).all(&tx).await?;
                lines.into_iter().map(|l| Line { name: l.name, qty: l.qty, cents: l.unit_cents }).collect()
            }
        };
        let cents = sum(&lines, discount);
        (now.discount_bp, now.cents) = (Set(discount), Set(cents));
        if discount != was.discount_bp {
            said.push(format!("Discount set to {}", money::percent(discount.into())));
        }
        if cents != was.cents {
            said.push(format!("Value changed from {} to {}", usd(was.cents), usd(cents)));
        }
    }
    if let Some(owner) = b.owner_id.filter(|&o| o != was.owner_id) {
        me.must_manage()?;
        let person = seller(&tx, owner).await?;
        now.owner_id = Set(owner);
        said.push(format!("Handed to {}", person.name));
        notify(
            &tx,
            me.id,
            [owner],
            "A deal was handed to you",
            &format!("{}, {}", was.name, usd(was.cents)),
            &format!("/pipeline?deal={id}"),
        )
        .await?;
    }
    if !said.is_empty() {
        now.touched_at = Set(Utc::now());
        now.update(&tx).await?;
        let text = said.join(". ");
        notify(&tx, me.id, watchers(&tx, id).await?, &was.name, &text, &format!("/pipeline?deal={id}")).await?;
        write_down(&tx, &me, id, DoingKind::Move, text).await?;
        live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    }
    tx.commit().await?;
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct MoveDeal {
    /// Where the browser saw it. If somebody else moved it in the meantime, nothing happens.
    from: Stage,
    to: Stage,
    /// Needed when the deal is lost.
    #[ts(optional)]
    why: Option<String>,
}

async fn move_to(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<MoveDeal>) -> Api<DealPage> {
    let tx = app.db.begin().await?;
    let was = take(&tx, &me, id).await?;
    if was.stage != b.from {
        return Err(error::conflict(format!("Somebody else moved this deal. It is at \"{}\" now.", was.stage.label())));
    }
    if b.to == b.from {
        return show(&app.db, &me, id).await;
    }
    if !was.stage.open() {
        me.must_manage()?;
    }
    let now = Utc::now();
    let mut d = was.clone().into_active_model();
    (d.stage, d.touched_at, d.lost_why, d.closed_at) = (Set(b.to), Set(now), Set(None), Set((!b.to.open()).then_some(now)));
    let price = usd(was.cents);
    let link = format!("/pipeline?deal={id}");
    match b.to {
        Stage::Won => {
            (d.next_step, d.next_on) = (Set(String::new()), Set(None));
            write_down(&tx, &me, id, DoingKind::Won, format!("Won at {price}")).await?;
            let everybody = people::Entity::find().all(&tx).await?.into_iter().map(|p| p.id);
            notify(&tx, me.id, everybody, &format!("{} won {}", me.name, was.name), &price, &link).await?;
        }
        Stage::Lost => {
            let why = check::text(&b.why.unwrap_or_default(), "why", "why it was lost", 140)?;
            write_down(&tx, &me, id, DoingKind::Lost, format!("Lost: {why}")).await?;
            notify(&tx, me.id, watchers(&tx, id).await?, &format!("{} is lost", was.name), &why, &link).await?;
            (d.lost_why, d.next_step, d.next_on) = (Set(Some(why)), Set(String::new()), Set(None));
        }
        to => {
            let text = format!("{} to {}", was.stage.label(), to.label().to_lowercase());
            notify(&tx, me.id, watchers(&tx, id).await?, &was.name, &format!("Moved from {}", text.to_lowercase()), &link).await?;
            write_down(&tx, &me, id, DoingKind::Move, text).await?;
        }
    }
    d.update(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct NewDoing {
    pub kind: DoingKind,
    pub text: String,
}

impl NewDoing {
    /// People write down calls and notes. Moves are written down by the server.
    pub fn checked(&self) -> Result<String> {
        if !matches!(self.kind, DoingKind::Call | DoingKind::Meeting | DoingKind::Email | DoingKind::Note) {
            return Err(error::bad("Pick a call, a meeting, an email or a note."));
        }
        check::text(&self.text, "text", "what happened", 500)
    }
}

async fn log(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<NewDoing>) -> Api<DealPage> {
    let text = b.checked()?;
    let tx = app.db.begin().await?;
    let mut d = take(&tx, &me, id).await?.into_active_model();
    d.touched_at = Set(Utc::now());
    d.update(&tx).await?;
    write_down(&tx, &me, id, b.kind, text).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Deal])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct Watch {
    on: bool,
}

async fn watch(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<Watch>) -> Api<DealPage> {
    deals::Entity::find_by_id(id).one(&app.db).await?.ok_or_else(|| error::missing("deal"))?;
    if b.on {
        let row = watches::ActiveModel { person_id: Set(me.id), deal_id: Set(id) };
        let twice = sea_query::OnConflict::columns([watches::Column::PersonId, watches::Column::DealId]).do_nothing().to_owned();
        watches::Entity::insert(row).on_conflict(twice).exec_without_returning(&app.db).await?;
    } else {
        watches::Entity::delete_by_id((me.id, id)).exec(&app.db).await?;
    }
    show(&app.db, &me, id).await
}
