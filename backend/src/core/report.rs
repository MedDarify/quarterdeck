//! All the figures of a quarter, worked out from the deals. No figure is stored anywhere, so they always agree.
use super::commission::Plan;
use super::kinds::{Segment, Stage};
use super::money::share_bp;
use super::quarter::Quarter;
use chrono::{Datelike, NaiveDate};
use serde::Serialize;
use ts_rs::TS;
use uuid::Uuid;

/// The parts of a deal that the figures need.
#[derive(Clone, Debug)]
pub struct Sale {
    pub id: Uuid,
    pub name: String,
    pub owner: Uuid,
    pub segment: Segment,
    pub stage: Stage,
    pub cents: i64,
    pub made_on: NaiveDate,
    pub closes_on: NaiveDate,
    pub closed_on: Option<NaiveDate>,
}

/// A person with what they agreed to sell.
#[derive(Clone, Debug)]
pub struct Seller {
    pub id: Uuid,
    pub plan: Plan,
}

#[derive(Clone, Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Win {
    pub deal_id: Uuid,
    pub name: String,
    pub owner_id: Uuid,
    pub on: NaiveDate,
    pub cents: i64,
    /// Everything booked up to and with this deal.
    pub total: i64,
}

/// Where the money can be on a day that has not come yet.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Ahead {
    pub on: NaiveDate,
    /// Booked, and the likely part of every open deal that should close by then.
    pub likely: i64,
    /// The same if every one of them is won.
    pub all: i64,
}

#[derive(Clone, Debug, Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Month {
    pub starts: NaiveDate,
    pub booked: i64,
    /// Open deals that should close in this month, by how far they are.
    pub terms: i64,
    pub proposal: i64,
    pub early: i64,
}

#[derive(Clone, Debug, Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct SegmentSum {
    pub segment: Segment,
    pub booked: i64,
    pub open: i64,
    pub won: i64,
    pub lost: i64,
}

/// How one person does.
#[derive(Clone, Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Standing {
    pub id: Uuid,
    pub quota: i64,
    pub booked: i64,
    pub forecast: i64,
    /// Booked, in hundredths of a percent of the quota.
    pub reached_bp: i64,
    pub won: i64,
    pub lost: i64,
    /// None when the person who asks may not see it.
    pub commission: Option<i64>,
    /// Booked in each month and in each week of the quarter.
    pub months: Vec<i64>,
    pub weeks: Vec<i64>,
    pub segments: Vec<SegmentSum>,
}

/// A quarter in short, to see which way things go.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Past {
    pub label: String,
    pub booked: i64,
    pub won: i64,
    /// Won up to the day of the quarter that the report is about, for a fair comparison.
    pub won_by_now: i64,
    pub lost: i64,
    pub average: i64,
    pub average_days: i64,
}

#[derive(Clone, Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, export_to = "types.ts")]
pub struct Report {
    pub quota: i64,
    pub booked: i64,
    /// Booked, and the likely part of what should still close in this quarter.
    pub forecast: i64,
    /// Everything open that should close in this quarter.
    pub open: i64,
    pub reached_bp: i64,
    /// Booked on the same day of the quarter before.
    pub booked_before: i64,
    pub days: i64,
    /// 0 on the first day. The number of days when the quarter is over.
    pub day: i64,
    /// What has to be booked in every week that is left to reach the quota. None when it is reached or over.
    pub needed_a_week: Option<i64>,
    pub won: i64,
    pub lost: i64,
    pub average: i64,
    /// Days from the first talk to the win.
    pub average_days: i64,
    /// The quarters before and this one, the oldest first. It begins with the first in which a deal was decided.
    pub trend: Vec<Past>,
    pub wins: Vec<Win>,
    pub ahead: Vec<Ahead>,
    pub months: Vec<Month>,
    pub segments: Vec<SegmentSum>,
    pub people: Vec<Standing>,
}

fn sum<'a>(sales: impl Iterator<Item = &'a Sale>) -> i64 {
    sales.map(|s| s.cents).sum()
}

fn segments<'a>(closed: impl Iterator<Item = &'a Sale> + Clone, open: impl Iterator<Item = &'a Sale> + Clone) -> Vec<SegmentSum> {
    Segment::ALL
        .iter()
        .map(|&segment| {
            let here = closed.clone().filter(|s| s.segment == segment);
            SegmentSum {
                segment,
                booked: sum(here.clone().filter(|s| s.stage == Stage::Won)),
                open: sum(open.clone().filter(|s| s.segment == segment)),
                won: here.clone().filter(|s| s.stage == Stage::Won).count() as i64,
                lost: here.filter(|s| s.stage == Stage::Lost).count() as i64,
            }
        })
        .collect()
}

fn same_month(a: NaiveDate, b: NaiveDate) -> bool {
    (a.year(), a.month()) == (b.year(), b.month())
}

/// What a won deal brings, and how many days it took from the first talk.
fn averages(won: &[&Sale]) -> (i64, i64) {
    let count = won.len().max(1) as i64;
    let took = |s: &&Sale| (s.closed_on.expect("a won deal has a day") - s.made_on).num_days();
    (sum(won.iter().copied()) / count, won.iter().map(took).sum::<i64>() / count)
}

fn past(quarter: Quarter, day: i64, closed: &[&Sale]) -> Past {
    let won: Vec<&Sale> = closed.iter().copied().filter(|s| s.stage == Stage::Won).collect();
    let (average, average_days) = averages(&won);
    Past {
        label: quarter.label(),
        booked: sum(won.iter().copied()),
        won: won.len() as i64,
        won_by_now: won.iter().filter(|s| s.closed_on.is_some_and(|d| (d - quarter.starts).num_days() <= day)).count() as i64,
        lost: (closed.len() - won.len()) as i64,
        average,
        average_days,
    }
}

/// `earlier` are the quarters before, the latest first. `sales` may hold deals of other quarters too. They are left out
/// where they do not belong.
pub fn build(quarter: Quarter, earlier: &[Quarter], today: NaiveDate, sellers: &[Seller], sales: &[Sale]) -> Report {
    let ours = |s: &&Sale| sellers.iter().any(|p| p.id == s.owner);
    let closed_in = |q: Quarter| move |s: &&Sale| s.closed_on.is_some_and(|d| q.has(d));
    // A late deal has a date in the past. It can still close from today on. In a quarter that is over nothing can.
    let closes = |s: &Sale| s.closes_on.max(today);
    let mut closed: Vec<&Sale> = sales.iter().filter(ours).filter(closed_in(quarter)).collect();
    closed.sort_by_key(|s| (s.closed_on, s.id));
    let mut open: Vec<&Sale> = sales.iter().filter(ours).filter(|s| s.stage.open() && quarter.has(closes(s))).collect();
    open.sort_by_key(|s| (closes(s), s.id));
    let won: Vec<&Sale> = closed.iter().copied().filter(|s| s.stage == Stage::Won).collect();

    let mut total = 0;
    let wins: Vec<Win> = won
        .iter()
        .map(|s| {
            total += s.cents;
            Win {
                deal_id: s.id,
                name: s.name.clone(),
                owner_id: s.owner,
                on: s.closed_on.expect("a won deal has a day"),
                cents: s.cents,
                total,
            }
        })
        .collect();
    let booked = total;

    let mut ahead = Vec::new();
    if quarter.has(today) {
        ahead.push(Ahead { on: today, likely: booked, all: booked });
        let (mut likely, mut all) = (booked, booked);
        for s in &open {
            likely += s.stage.weighted(s.cents);
            all += s.cents;
            let next = Ahead { on: closes(s), likely, all };
            // The first point is today as it is. What can still close today comes after it as a point of its own.
            match ahead[1..].last_mut() {
                Some(last) if last.on == next.on => *last = next,
                _ => ahead.push(next),
            }
        }
        if ahead.last().is_some_and(|a| a.on < quarter.ends()) {
            ahead.push(Ahead { on: quarter.ends(), likely, all });
        }
    }

    let quota: i64 = sellers.iter().map(|p| p.plan.quota).sum();
    let forecast = booked + open.iter().map(|s| s.stage.weighted(s.cents)).sum::<i64>();
    let day = (today - quarter.starts).num_days().clamp(0, quarter.days());
    let left = quarter.days() - day;
    let (average, average_days) = averages(&won);
    let in_quarter = |q: Quarter| -> Vec<&Sale> { sales.iter().filter(ours).filter(closed_in(q)).collect() };
    let trend = earlier.iter().rev().chain([&quarter]).map(|&q| past(q, day, &in_quarter(q)));

    let people = sellers
        .iter()
        .map(|p| {
            let mine = |s: &&&Sale| s.owner == p.id;
            let booked = sum(won.iter().filter(mine).copied());
            let mut weeks = vec![0; (quarter.days() as usize).div_ceil(7)];
            for s in won.iter().filter(mine) {
                weeks[((s.closed_on.expect("a won deal has a day") - quarter.starts).num_days() / 7) as usize] += s.cents;
            }
            Standing {
                id: p.id,
                quota: p.plan.quota,
                booked,
                forecast: booked + open.iter().filter(mine).map(|s| s.stage.weighted(s.cents)).sum::<i64>(),
                reached_bp: share_bp(booked, p.plan.quota),
                won: won.iter().filter(mine).count() as i64,
                lost: closed.iter().filter(mine).filter(|s| s.stage == Stage::Lost).count() as i64,
                commission: Some(p.plan.earned(booked)),
                months: quarter
                    .months()
                    .map(|m| sum(won.iter().filter(mine).copied().filter(|s| s.closed_on.is_some_and(|d| same_month(d, m)))))
                    .to_vec(),
                weeks,
                segments: segments(closed.iter().filter(mine).copied(), open.iter().filter(mine).copied()),
            }
        })
        .collect();

    Report {
        quota,
        booked,
        forecast,
        open: sum(open.iter().copied()),
        reached_bp: share_bp(booked, quota),
        booked_before: earlier.first().map_or(0, |before| {
            let by_now = |s: &&Sale| s.stage == Stage::Won && s.closed_on.is_some_and(|d| (d - before.starts).num_days() <= day);
            sum(in_quarter(*before).into_iter().filter(by_now))
        }),
        days: quarter.days(),
        day,
        needed_a_week: (left > 0 && booked < quota).then(|| (quota - booked) * 7 / left),
        won: won.len() as i64,
        lost: (closed.len() - won.len()) as i64,
        average,
        average_days,
        trend: trend.skip_while(|p| p.won + p.lost == 0).collect(),
        wins,
        ahead,
        months: quarter
            .months()
            .map(|starts| {
                let within = |d| same_month(d, starts);
                let at = |stages: &[Stage]| sum(open.iter().copied().filter(|s| within(closes(s)) && stages.contains(&s.stage)));
                Month {
                    starts,
                    booked: sum(won.iter().copied().filter(|s| s.closed_on.is_some_and(within))),
                    terms: at(&[Stage::Terms]),
                    proposal: at(&[Stage::Proposal]),
                    early: at(&[Stage::Talk, Stage::Survey]),
                }
            })
            .to_vec(),
        segments: segments(closed.iter().copied(), open.iter().copied()),
        people,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day(s: &str) -> NaiveDate {
        s.parse().unwrap()
    }

    fn sale(owner: Uuid, stage: Stage, cents: i64, on: &str) -> Sale {
        let closed_on = (!stage.open()).then(|| day(on));
        Sale {
            id: Uuid::new_v4(),
            name: "A".into(),
            owner,
            segment: Segment::Schools,
            stage,
            cents,
            made_on: day("2026-10-01"),
            closes_on: day(on),
            closed_on,
        }
    }

    fn world() -> (Quarter, [Quarter; 2], Vec<Seller>, Vec<Sale>) {
        let (a, b) = (Uuid::new_v4(), Uuid::new_v4());
        let plan = Plan { quota: 100_000, rate_bp: 600, extra_bp: 900 };
        let q = Quarter::of(day("2026-12-15"), 2);
        let sales = vec![
            sale(a, Stage::Won, 40_000, "2026-11-03"),
            sale(a, Stage::Won, 20_000, "2026-12-10"),
            sale(b, Stage::Won, 30_000, "2026-12-01"),
            sale(b, Stage::Lost, 99_000, "2026-12-02"),
            sale(a, Stage::Terms, 10_000, "2027-01-10"),
            sale(b, Stage::Proposal, 20_000, "2026-12-01"),         // late
            sale(b, Stage::Talk, 50_000, "2027-02-01"),             // next quarter
            sale(b, Stage::Won, 25_000, "2026-08-05"),              // the quarter before
            sale(b, Stage::Won, 25_000, "2026-10-30"),              // the quarter before, but later than today is in this one
            sale(Uuid::new_v4(), Stage::Won, 77_000, "2026-12-01"), // somebody else
        ];
        (q, [q.before(2), q.before(2).before(2)], vec![Seller { id: a, plan }, Seller { id: b, plan }], sales)
    }

    #[test]
    fn all_figures_agree() {
        let (q, before, sellers, sales) = world();
        let r = build(q, &before, day("2026-12-15"), &sellers, &sales);
        assert_eq!(r.booked, 90_000);
        assert_eq!(r.quota, 200_000);
        assert_eq!(r.forecast, 90_000 + 8_000 + 10_000);
        assert_eq!(r.open, 30_000);
        assert_eq!((r.won, r.lost, r.average), (3, 1, 30_000));
        assert_eq!(r.wins.last().unwrap().total, r.booked);
        assert_eq!(r.months.iter().map(|m| m.booked).sum::<i64>(), r.booked);
        assert_eq!(r.months.iter().map(|m| m.terms + m.proposal + m.early).sum::<i64>(), r.open);
        assert_eq!(r.segments.iter().map(|s| s.booked).sum::<i64>(), r.booked);
        assert_eq!(r.people.iter().map(|p| p.booked).sum::<i64>(), r.booked);
        assert_eq!(r.people.iter().map(|p| p.forecast).sum::<i64>(), r.forecast);
        assert!(r.people.iter().all(|p| p.weeks.iter().sum::<i64>() == p.booked && p.months.iter().sum::<i64>() == p.booked));
        assert_eq!((r.day, r.days, r.booked_before), (44, 92, 25_000));
        assert_eq!(r.needed_a_week, Some(110_000 * 7 / 48));
    }

    #[test]
    fn the_trend_starts_with_the_first_quarter_that_has_deals_and_ends_with_this_one() {
        let (q, before, sellers, sales) = world();
        let r = build(q, &before, day("2026-12-15"), &sellers, &sales);
        let got: Vec<_> = r.trend.iter().map(|p| (p.label.as_str(), p.booked, p.won, p.won_by_now, p.lost)).collect();
        assert_eq!(got, [("Q3 2026", 50_000, 2, 1, 0), ("Q4 2026", 90_000, 3, 3, 1)]);
        assert_eq!(r.trend.last().map(|p| (p.average, p.average_days)), Some((r.average, r.average_days)));
    }

    #[test]
    fn the_route_starts_at_what_is_booked_and_ends_at_the_forecast() {
        let (q, before, sellers, sales) = world();
        let r = build(q, &before, day("2026-12-15"), &sellers, &sales);
        let want = [
            ("2026-12-15", 90_000, 90_000),
            ("2026-12-15", 100_000, 110_000),
            ("2027-01-10", 108_000, 120_000),
            ("2027-01-31", 108_000, 120_000),
        ];
        assert_eq!(r.ahead, want.map(|(on, likely, all)| Ahead { on: day(on), likely, all }));
        assert_eq!(r.ahead.last().unwrap().likely, r.forecast);
    }

    #[test]
    fn nothing_is_ahead_when_a_quarter_is_over() {
        let (q, before, sellers, sales) = world();
        let r = build(q, &before, day("2027-03-01"), &sellers, &sales);
        assert!(r.ahead.is_empty());
        assert_eq!((r.forecast, r.open, r.needed_a_week, r.day), (90_000, 0, None, 92));
    }

    #[test]
    fn an_empty_quarter_is_all_zeros() {
        let q = Quarter::of(day("2026-12-15"), 2);
        let r = build(q, &[], day("2026-11-01"), &[], &[]);
        assert_eq!((r.quota, r.booked, r.average, r.average_days, r.reached_bp), (0, 0, 0, 0, 0));
        assert_eq!(r.ahead.len(), 2);
        assert!(r.trend.is_empty());
    }
}
