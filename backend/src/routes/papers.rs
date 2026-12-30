//! Four sheets of paper: the report of a quarter, the brief for a call, a proposal, and a commission statement.
//! Each has a page to look at and a PDF to send: /papers/report and /papers/report.pdf.
use crate::auth::Me;
use crate::books;
use crate::core::money::{discount, percent, share_bp, usd, usd_round};
use crate::entities::{deal_lines, deals, people};
use crate::error::{self, Path, Query, Result};
use crate::paper::{Bar, Block, Paper, fact, file_name, heads};
use crate::routes::{leads, team};
use crate::state::App;
use axum::extract::State;
use axum::http::header;
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use chrono::{Duration, NaiveDate};
use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QueryOrder};
use serde::Deserialize;
use std::collections::HashMap;
use uuid::Uuid;

pub fn routes() -> Router<App> {
    Router::new().route("/papers/{kind}", get(paper))
}

#[derive(Deserialize)]
struct About {
    quarter: Option<NaiveDate>,
    who: Option<Uuid>,
    deal: Option<Uuid>,
    lead: Option<Uuid>,
}

async fn paper(State(app): State<App>, me: Me, Path(kind): Path<String>, Query(a): Query<About>) -> Result<Response> {
    let (kind, as_pdf) = kind.strip_suffix(".pdf").map_or((kind.as_str(), false), |k| (k, true));
    let which = |id: Option<Uuid>| id.ok_or_else(|| error::missing("paper"));
    let paper = match kind {
        "report" => report(&app.db, a.quarter, a.who).await?,
        "brief" => brief(&app.db, &me, which(a.lead)?).await?,
        "proposal" => proposal(&app.db, which(a.deal)?).await?,
        "commission" => commission(&app.db, &me, which(a.who)?, a.quarter).await?,
        _ => return Err(error::missing("paper")),
    };
    if !as_pdf {
        return Ok(Json(paper).into_response());
    }
    let name = format!("attachment; filename=\"{}.pdf\"", paper.file);
    Ok(([(header::CONTENT_TYPE, "application/pdf".to_string()), (header::CONTENT_DISPOSITION, name)], paper.pdf()).into_response())
}

fn day(d: NaiveDate) -> String {
    d.format("%-d %B %Y").to_string()
}

fn short(d: NaiveDate) -> String {
    d.format("%-d %b").to_string()
}

fn made_on() -> String {
    format!("Made on {} with Quarterdeck", day(books::today()))
}

async fn names(db: &impl ConnectionTrait) -> Result<HashMap<Uuid, String>> {
    Ok(people::Entity::find().all(db).await?.into_iter().map(|p| (p.id, p.name)).collect())
}

async fn report(db: &impl ConnectionTrait, starts: Option<NaiveDate>, who: Option<Uuid>) -> Result<Paper> {
    let company = books::company(db).await?.name;
    let (quarter, r) = books::report(db, starts, who).await?;
    let names = names(db).await?;
    let name = |id: &Uuid| names.get(id).cloned().unwrap_or_default();
    let whose = who.map(|id| name(&id));
    let over = r.day >= r.days;
    let intro = match (over, r.needed_a_week) {
        (true, _) => {
            format!("{} closed at {} of the quota, with {} deals won and {} lost.", quarter.label(), percent(r.reached_bp), r.won, r.lost)
        }
        (false, Some(need)) => {
            format!("Day {} of {}. To reach the quota, {} has to be booked in every week that is left.", r.day + 1, r.days, usd_round(need))
        }
        (false, None) => format!("Day {} of {}. The quota is reached.", r.day + 1, r.days),
    };
    let mut best = r.wins.clone();
    best.sort_by_key(|w| -w.cents);
    let shown = best.len().min(8);
    let rest: i64 = best[shown..].iter().map(|w| w.cents).sum();
    let mut sums = Vec::new();
    if best.len() > shown {
        sums.push(vec![format!("{} other deals", best.len() - shown), String::new(), String::new(), usd(rest)]);
    }
    sums.push(vec!["Booked".into(), String::new(), String::new(), usd(r.booked)]);
    let bar = |label: String, booked: i64, of: i64, text: String| Bar { label, text, length: share_bp(booked, of).min(10_000) / 10 };
    let biggest = r.segments.iter().map(|s| s.booked).max().unwrap_or(0);
    let mut blocks = vec![Block::Table {
        title: "The biggest deals".into(),
        heads: heads(&["Customer", "Sold by", ">Won on", ">Value"]),
        rows: best[..shown].iter().map(|w| vec![w.name.clone(), name(&w.owner_id), short(w.on), usd(w.cents)]).collect(),
        sums,
    }];
    if who.is_none() {
        let bars =
            r.people.iter().map(|p| bar(name(&p.id), p.booked, p.quota, format!("{}, {}", usd_round(p.booked), percent(p.reached_bp))));
        blocks.push(Block::Bars { title: "Booked against the quota".into(), bars: bars.collect() });
    }
    let bars =
        r.segments.iter().map(|s| bar(s.segment.label().into(), s.booked, biggest, format!("{}, {} won", usd_round(s.booked), s.won)));
    blocks.push(Block::Bars { title: "Who buys".into(), bars: bars.collect() });
    Ok(Paper {
        file: file_name(&format!("report {} {}", quarter.label(), whose.as_deref().unwrap_or(""))),
        company,
        title: match &whose {
            Some(n) => format!("{}, {n}", quarter.label()),
            None => format!("Sales report, {}", quarter.label()),
        },
        intro,
        facts: vec![
            fact("Booked", usd_round(r.booked)),
            fact("Quota", usd_round(r.quota)),
            fact(if over { "Reached" } else { "Forecast" }, if over { percent(r.reached_bp) } else { usd_round(r.forecast) }),
            fact("Deals won", format!("{} of {}", r.won, r.won + r.lost)),
        ],
        blocks,
        foot: made_on(),
    })
}

async fn brief(db: &impl ConnectionTrait, me: &Me, id: Uuid) -> Result<Paper> {
    let company = books::company(db).await?.name;
    let page = leads::show(db, me, id).await?;
    let (l, names) = (page.lead, names(db).await?);
    let mut blocks = vec![
        Block::Words { title: "What they need".into(), lines: vec![l.need.clone()] },
        Block::Words {
            title: "Good questions".into(),
            lines: page.questions.iter().enumerate().map(|(n, q)| format!("{}. {q}", n + 1)).collect(),
        },
    ];
    if !page.like.is_empty() {
        blocks.push(Block::Table {
            title: format!("They bought from us: {}", l.segment.label().to_lowercase()),
            heads: heads(&["Customer", "Town", ">Value"]),
            rows: page.like.iter().map(|d| vec![d.name.clone(), d.city.clone(), usd(d.cents)]).collect(),
            sums: vec![],
        });
    }
    let said = page.doings.iter().take(6).map(|d| {
        let who = names.get(&d.person_id).map_or("", String::as_str);
        format!("{}, {who}, {}: {}", short(d.at.date_naive()), d.kind.label().to_lowercase(), d.text)
    });
    let said: Vec<String> = said.collect();
    blocks.push(Block::Words {
        title: "Until now".into(),
        lines: if said.is_empty() { vec!["Nobody has called yet.".into()] } else { said },
    });
    blocks.push(Block::Words { title: "Notes".into(), lines: vec![] });
    Ok(Paper {
        file: file_name(&format!("call brief {}", l.company)),
        company,
        title: format!("Before you call {}", l.company),
        intro: format!(
            "Ask for {}{}. {}, {}.",
            l.contact,
            if l.contact_role.is_empty() { String::new() } else { format!(", {}", l.contact_role) },
            l.phone,
            l.email
        ),
        facts: vec![
            fact("Town", l.city.clone()),
            fact("Rooms", l.rooms.to_string()),
            fact("Could be worth", usd_round(l.guess)),
            fact("Found us through", l.source.label()),
        ],
        blocks,
        foot: made_on(),
    })
}

async fn proposal(db: &impl ConnectionTrait, id: Uuid) -> Result<Paper> {
    let company = books::company(db).await?.name;
    let d = deals::Entity::find_by_id(id).one(db).await?.ok_or_else(|| error::missing("deal"))?;
    let owner = people::Entity::find_by_id(d.owner_id).one(db).await?.ok_or_else(|| error::missing("person"))?;
    let lines =
        deal_lines::Entity::find().filter(deal_lines::Column::DealId.eq(id)).order_by_asc(deal_lines::Column::Place).all(db).await?;
    let sum: i64 = lines.iter().map(|l| i64::from(l.qty) * l.unit_cents).sum();
    let mut sums = Vec::new();
    if d.discount_bp > 0 {
        sums.push(vec!["Sum".into(), String::new(), String::new(), usd(sum)]);
        sums.push(vec![
            format!("Discount, {}", percent(d.discount_bp.into())),
            String::new(),
            String::new(),
            usd(-discount(sum, d.discount_bp)),
        ]);
    }
    sums.push(vec!["To pay, without tax".into(), String::new(), String::new(), usd(d.cents)]);
    let open = d.stage.open();
    Ok(Paper {
        file: file_name(&format!("proposal {} {}", d.number, d.name)),
        title: format!("Proposal for {}", d.name),
        intro: format!("For {}{}, {}. From {}, {}.", d.contact, if d.contact_role.is_empty() { String::new() } else { format!(", {}", d.contact_role) }, d.city, owner.name, owner.email),
        facts: vec![
            fact("Number", d.number.to_string()),
            fact("Date", short(books::today())),
            fact(if open { "Good until" } else { "Closed on" }, short(d.closed_at.map_or((books::today() + Duration::days(30)).max(d.closes_on), |t| t.date_naive()))),
            fact("Price", usd(d.cents)),
        ],
        blocks: vec![
            Block::Table {
                title: "What you get".into(),
                heads: heads(&["Product or work", ">Number", ">Price", ">Together"]),
                rows: lines.iter().map(|l| vec![l.name.clone(), l.qty.to_string(), usd(l.unit_cents), usd(i64::from(l.qty) * l.unit_cents)]).collect(),
                sums,
            },
            Block::Words {
                title: "How it goes".into(),
                lines: vec![
                    "We measure your rooms, make the parts to size, and fit them on the days you choose. We take the packaging with us.".into(),
                    "Half is paid with the order, half after the fitting. If a room is not quieter than we said, we come back and change it for free.".into(),
                ],
            },
            Block::Sign { names: vec![format!("For {}", d.name), format!("For {company}")] },
        ],
        foot: made_on(),
        company,
    })
}

async fn commission(db: &impl ConnectionTrait, me: &Me, id: Uuid, starts: Option<NaiveDate>) -> Result<Paper> {
    let company = books::company(db).await?.name;
    let s = team::statement(db, me, id, starts).await?;
    let rate = |bp: i32| format!("{}%", f64::from(bp) / 100.0);
    let over = s.quarter.ends < books::today();
    Ok(Paper {
        file: file_name(&format!("commission {} {}", s.quarter.label, s.name)),
        company,
        title: format!("Commission of {}", s.name),
        intro: format!(
            "{}, {}. {} of every deal up to the quota, and {} of what is above it.{}",
            s.quarter.label,
            s.quarter.span,
            rate(s.rate_bp),
            rate(s.extra_bp),
            if over { "" } else { " The quarter is still open, so this can grow." }
        ),
        facts: vec![
            fact("Sold", usd(s.booked)),
            fact("Quota", usd(s.quota)),
            fact("Reached", percent(share_bp(s.booked, s.quota))),
            fact("Commission", usd(s.commission)),
        ],
        blocks: vec![
            Block::Table {
                title: format!("{} won deals", s.deals.len()),
                heads: heads(&["Customer", ">Won on", ">Value", ">Sold so far", ">Commission"]),
                rows: s
                    .deals
                    .iter()
                    .map(|d| {
                        let star = if d.above { " *" } else { "" };
                        vec![format!("{}{star}", d.name), short(d.on), usd(d.cents), usd(d.total), usd(d.commission)]
                    })
                    .collect(),
                sums: vec![vec!["Together".into(), String::new(), usd(s.booked), String::new(), usd(s.commission)]],
            },
            Block::Words {
                title: "How it is counted".into(),
                lines: vec![if s.booked > s.quota {
                    format!("* From here on the quota of {} is passed. The part above it is paid at {}.", usd(s.quota), rate(s.extra_bp))
                } else {
                    format!(
                        "{} more and the quota is reached. Everything after that is paid at {}.",
                        usd(s.quota - s.booked),
                        rate(s.extra_bp)
                    )
                }],
            },
        ],
        foot: made_on(),
    })
}
