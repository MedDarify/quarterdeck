//! People who asked, and who looks after them.
use crate::auth::Me;
use crate::check;
use crate::core::catalogue;
use crate::core::kinds::{DoingKind, LeadStatus, Segment, Source, Stage};
use crate::core::money::usd;
use crate::entities::{deals, doings, leads};
use crate::error::{self, Api, Body, Path, Result};
use crate::live::{self, News, Tag};
use crate::routes::deals::{Doing, NewDoing, notify, seller};
use crate::state::App;
use axum::extract::State;
use axum::routing::{get, post, put};
use axum::{Json, Router};
use chrono::{DateTime, Utc};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use ts_rs::TS;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new()
        .route("/leads", get(list).post(add))
        .route("/leads/owners", put(hand_out))
        .route("/leads/{id}", get(page))
        .route("/leads/{id}/doings", post(log))
        .route("/leads/{id}/drop", post(drop_it))
}

#[derive(Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Lead {
    pub id: Uuid,
    pub company: String,
    pub contact: String,
    pub contact_role: String,
    pub email: String,
    pub phone: String,
    pub city: String,
    pub segment: Segment,
    pub source: Source,
    pub status: LeadStatus,
    pub need: String,
    pub rooms: i32,
    /// What it could be worth.
    pub guess: i64,
    pub owner_id: Option<Uuid>,
    pub deal_id: Option<Uuid>,
    pub made_at: DateTime<Utc>,
    pub touched_at: Option<DateTime<Utc>>,
}

impl From<leads::Model> for Lead {
    fn from(l: leads::Model) -> Self {
        Self {
            id: l.id,
            company: l.company,
            contact: l.contact,
            contact_role: l.contact_role,
            email: l.email,
            phone: l.phone,
            city: l.city,
            segment: l.segment,
            source: l.source,
            status: l.status,
            need: l.need,
            rooms: l.rooms,
            guess: l.guess_cents,
            owner_id: l.owner_id,
            deal_id: l.deal_id,
            made_at: l.made_at,
            touched_at: l.touched_at,
        }
    }
}

/// A customer of the same kind, to talk about on the phone.
#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Like {
    pub deal_id: Uuid,
    pub name: String,
    pub city: String,
    pub cents: i64,
}

#[derive(Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct LeadPage {
    pub lead: Lead,
    pub doings: Vec<Doing>,
    pub questions: Vec<String>,
    pub like: Vec<Like>,
    pub may_change: bool,
}

async fn list(State(app): State<App>, _: Me) -> Api<Vec<Lead>> {
    let all = leads::Entity::find().order_by_desc(leads::Column::MadeAt).all(&app.db).await?;
    Ok(Json(all.into_iter().map(Into::into).collect()))
}

pub async fn show(db: &impl ConnectionTrait, me: &Me, id: Uuid) -> Result<LeadPage> {
    let lead = leads::Entity::find_by_id(id).one(db).await?.ok_or_else(|| error::missing("lead"))?;
    let doings = doings::Entity::find().filter(doings::Column::LeadId.eq(id)).order_by_desc(doings::Column::At).all(db).await?;
    let like = deals::Entity::find()
        .filter(deals::Column::Segment.eq(lead.segment))
        .filter(deals::Column::Stage.eq(Stage::Won))
        .order_by_desc(deals::Column::ClosedAt)
        .limit(3)
        .all(db)
        .await?;
    Ok(LeadPage {
        may_change: me.may_change(lead.owner_id.unwrap_or(me.id)) && !matches!(lead.status, LeadStatus::Deal),
        questions: catalogue::questions(lead.segment).map(Into::into).to_vec(),
        like: like.into_iter().map(|d| Like { deal_id: d.id, name: d.name, city: d.city, cents: d.cents }).collect(),
        lead: lead.into(),
        doings: doings.into_iter().map(Into::into).collect(),
    })
}

async fn page(State(app): State<App>, me: Me, Path(id): Path<Uuid>) -> Api<LeadPage> {
    show(&app.db, &me, id).await.map(Json)
}

#[derive(Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct NewLead {
    company: String,
    contact: String,
    contact_role: String,
    email: String,
    phone: String,
    city: String,
    segment: Segment,
    source: Source,
    need: String,
    rooms: i32,
    guess: i64,
}

async fn add(State(app): State<App>, me: Me, Body(b): Body<NewLead>) -> Api<LeadPage> {
    if !(1..=1_000).contains(&b.rooms) {
        return Err(error::field("rooms", "Enter a number of rooms from 1 to 1000."));
    }
    if !(0..=1_000_000_000).contains(&b.guess) {
        return Err(error::field("guess", "Enter an amount up to $10,000,000."));
    }
    let lead = leads::ActiveModel {
        id: Set(Uuid::new_v4()),
        company: Set(check::text(&b.company, "company", "the name of the company", 80)?),
        contact: Set(check::text(&b.contact, "contact", "the name of a person", 80)?),
        contact_role: Set(check::maybe(&b.contact_role, "contactRole", 80)?),
        email: Set(check::email(&b.email)?),
        phone: Set(check::maybe(&b.phone, "phone", 40)?),
        city: Set(check::text(&b.city, "city", "a town", 60)?),
        segment: Set(b.segment),
        source: Set(b.source),
        status: Set(LeadStatus::New),
        need: Set(check::text(&b.need, "need", "what they need", 400)?),
        rooms: Set(b.rooms),
        guess_cents: Set(b.guess),
        // A rep keeps what they find. A manager hands it out.
        owner_id: Set((!me.manager()).then_some(me.id)),
        deal_id: Set(None),
        made_at: Set(Utc::now()),
        touched_at: Set(None),
    };
    let tx = app.db.begin().await?;
    let lead = lead.insert(&tx).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Lead])).await?;
    tx.commit().await?;
    show(&app.db, &me, lead.id).await.map(Json)
}

/// Who looks after a lead. None is nobody.
#[derive(Clone, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
struct Owner {
    lead_id: Uuid,
    owner_id: Option<Uuid>,
}

/// Hands out many leads in one go, and answers who had them. Sending that answer back is the undo.
async fn hand_out(State(app): State<App>, me: Me, Body(b): Body<Vec<Owner>>) -> Api<Vec<Owner>> {
    if b.is_empty() || b.len() > 500 {
        return Err(error::bad("Pick between 1 and 500 leads."));
    }
    let tx = app.db.begin().await?;
    let mut found: HashMap<Uuid, leads::Model> = leads::Entity::find()
        .filter(leads::Column::Id.is_in(b.iter().map(|o| o.lead_id)))
        .order_by_asc(leads::Column::Id)
        .lock_exclusive()
        .all(&tx)
        .await?
        .into_iter()
        .map(|l| (l.id, l))
        .collect();
    let (mut before, mut fresh) = (Vec::new(), HashMap::<Uuid, Vec<String>>::new());
    for o in &b {
        let lead = found.remove(&o.lead_id).ok_or_else(|| error::missing("lead"))?;
        if matches!(lead.status, LeadStatus::Deal) {
            return Err(error::conflict(format!("{} is a deal already. Hand over the deal instead.", lead.company)));
        }
        // A rep can take a free lead, and give back their own.
        let own = |id: Option<Uuid>| id.is_none_or(|id| id == me.id);
        if !me.manager() && !(own(lead.owner_id) && own(o.owner_id)) {
            return Err(error::forbidden());
        }
        if lead.owner_id == o.owner_id {
            continue;
        }
        before.push(Owner { lead_id: lead.id, owner_id: lead.owner_id });
        if let Some(owner) = o.owner_id {
            fresh.entry(owner).or_default().push(lead.company.clone());
        }
        let mut lead = lead.into_active_model();
        lead.owner_id = Set(o.owner_id);
        lead.update(&tx).await?;
    }
    for (owner, names) in fresh {
        seller(&tx, owner).await?;
        let title = if names.len() == 1 { "A new lead for you".into() } else { format!("{} new leads for you", names.len()) };
        let text = if names.len() > 3 { format!("{} and {} more", names[..3].join(", "), names.len() - 3) } else { names.join(", ") };
        notify(&tx, me.id, [owner], &title, &text, "/leads?owner=me").await?;
    }
    live::tell(&tx, &News::changed(me.id, &[Tag::Lead])).await?;
    tx.commit().await?;
    Ok(Json(before))
}

async fn take(tx: &DatabaseTransaction, me: &Me, id: Uuid) -> Result<leads::Model> {
    let lead = leads::Entity::find_by_id(id).lock_exclusive().one(tx).await?.ok_or_else(|| error::missing("lead"))?;
    me.must_own(lead.owner_id.unwrap_or(me.id))?;
    if matches!(lead.status, LeadStatus::Deal) {
        return Err(error::conflict("This lead has become a deal. Go on with the deal."));
    }
    Ok(lead)
}

async fn write_down(tx: &impl ConnectionTrait, me: &Me, lead: Uuid, kind: DoingKind, text: String) -> Result<()> {
    let doing = doings::ActiveModel {
        id: Set(Uuid::new_v4()),
        at: Set(Utc::now()),
        person_id: Set(me.id),
        deal_id: Set(None),
        lead_id: Set(Some(lead)),
        kind: Set(kind),
        text: Set(text),
    };
    doing.insert(tx).await?;
    Ok(())
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct LeadDoing {
    #[serde(flatten)]
    #[ts(flatten)]
    what: NewDoing,
    /// Somebody answered.
    reached: bool,
}

async fn log(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<LeadDoing>) -> Api<LeadPage> {
    let text = b.what.checked()?;
    let tx = app.db.begin().await?;
    let was = take(&tx, &me, id).await?;
    let status = match (b.what.kind, b.reached, was.status) {
        (DoingKind::Note, _, status) => status,
        (_, true, _) => LeadStatus::Talking,
        (_, false, LeadStatus::Talking) => LeadStatus::Talking,
        _ => LeadStatus::Tried,
    };
    let owner = was.owner_id;
    let mut lead = was.into_active_model();
    (lead.status, lead.touched_at) = (Set(status), Set(Some(Utc::now())));
    if owner.is_none() && !me.manager() {
        lead.owner_id = Set(Some(me.id)); // who calls first looks after it
    }
    lead.update(&tx).await?;
    write_down(&tx, &me, id, b.what.kind, text).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Lead])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await.map(Json)
}

#[derive(Deserialize, TS)]
#[ts(export, export_to = "types.ts")]
struct DropLead {
    why: String,
}

async fn drop_it(State(app): State<App>, me: Me, Path(id): Path<Uuid>, Body(b): Body<DropLead>) -> Api<LeadPage> {
    let why = check::text(&b.why, "why", "why you drop it", 140)?;
    let tx = app.db.begin().await?;
    let lead = take(&tx, &me, id).await?;
    let guess = usd(lead.guess_cents);
    let mut lead = lead.into_active_model();
    (lead.status, lead.touched_at) = (Set(LeadStatus::Dropped), Set(Some(Utc::now())));
    lead.update(&tx).await?;
    write_down(&tx, &me, id, DoingKind::Note, format!("Dropped, it could have been {guess}: {why}")).await?;
    live::tell(&tx, &News::changed(me.id, &[Tag::Lead])).await?;
    tx.commit().await?;
    show(&app.db, &me, id).await.map(Json)
}
