//! The sample company: Hushwood makes rooms quiet. It is made around today, so there is always a quarter in full swing.
use crate::books::{midnight, today};
use crate::core::catalogue::PRODUCTS;
use crate::core::kinds::{DoingKind, LeadStatus, Role, Segment, Source, Stage};
use crate::core::money::{total, usd};
use crate::core::quarter::Quarter;
use crate::core::secrets;
use crate::entities::{company, deal_lines, deals, doings, leads, notices, people, quotas, watches};
use chrono::{DateTime, Datelike, Duration, NaiveDate, Utc, Weekday};
use sea_orm::{ActiveModelTrait, ConnectionTrait, DbErr, EntityTrait, IntoActiveModel, PaginatorTrait};
use std::collections::HashSet;
use uuid::Uuid;

pub const DOMAIN: &str = "@hushwood.test";

/// Small and always the same, so two sample companies made on one day are equal.
struct Dice(u64);

impl Dice {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// A number from `low` to `high`, both included.
    fn from(&mut self, low: i64, high: i64) -> i64 {
        low + (self.next() % (high - low + 1) as u64) as i64
    }

    fn pick<T: Copy>(&mut self, list: &[T]) -> T {
        list[self.from(0, list.len() as i64 - 1) as usize]
    }

    fn one_in(&mut self, n: i64) -> bool {
        self.from(1, n) == 1
    }
}

const FIRST: &[&str] = &[
    "Ada", "Bruno", "Carla", "Dina", "Emil", "Farah", "Goran", "Helena", "Idris", "Jana", "Karim", "Lena", "Marta", "Noor", "Oscar",
    "Paula", "Rafael", "Sofia", "Tariq", "Vera", "Wim", "Yara", "Zoe", "Henrik",
];
const LAST: &[&str] = &[
    "Almeida",
    "Becker",
    "Costa",
    "Dahl",
    "Eriksen",
    "Ferreira",
    "Gruber",
    "Haddad",
    "Ivanova",
    "Jansen",
    "Keller",
    "Lopes",
    "Moreau",
    "Novak",
    "Olsen",
    "Peeters",
    "Rossi",
    "Santos",
    "Tazi",
    "Vermeer",
    "Wagner",
    "Zielinski",
];
const TOWNS: &[&str] = &[
    "Lisbon", "Porto", "Ghent", "Antwerp", "Utrecht", "Leeds", "Bristol", "Lyon", "Nantes", "Turin", "Graz", "Malmö", "Aarhus", "Valencia",
    "Rabat", "Tangier", "Leipzig", "Basel", "Cork", "Gdansk",
];
const PLACES: &[&str] = &[
    "Riverside",
    "Harbour",
    "Linden",
    "Northgate",
    "Old Mill",
    "Station",
    "Maple",
    "Hillcrest",
    "Canal",
    "Lakeside",
    "Orchard",
    "Bridge Street",
    "Westfield",
    "Saffron",
    "Juniper",
    "Copper",
    "Marina",
    "Kestrel",
    "Foxglove",
    "Granary",
    "Lantern",
    "Beacon",
    "Meadow",
    "Brick Lane",
    "Parkside",
    "Willow",
    "Cobalt",
    "Sable",
    "Tamarind",
    "Quarry",
    "Elm Court",
    "Skylark",
    "Bellevue",
    "Terrace",
    "Chapel",
    "Ironside",
    "Cedar",
    "Southbank",
    "Plaza",
    "Violet",
];

fn kinds(segment: Segment) -> &'static [&'static str] {
    match segment {
        Segment::Offices => &["Insurance", "Legal", "Architects", "Software", "Logistics", "Accounting", "Energy"],
        Segment::Schools => &["Primary School", "High School", "College", "Nursery", "Music School"],
        Segment::Restaurants => &["Kitchen", "Bistro", "Canteen", "Bakery", "Brasserie"],
        Segment::Studios => &["Studios", "Sound", "Radio", "Pictures", "Podcasts"],
        Segment::Hotels => &["Hotel", "Lodge", "Inn", "Residence"],
    }
}

fn roles(segment: Segment) -> &'static [&'static str] {
    match segment {
        Segment::Offices => &["Office manager", "Head of buildings", "Finance director"],
        Segment::Schools => &["Head teacher", "Building manager", "Bursar"],
        Segment::Restaurants => &["Owner", "General manager", "Head chef"],
        Segment::Studios => &["Studio manager", "Owner", "Chief engineer"],
        Segment::Hotels => &["Hotel manager", "Head of buildings", "Owner"],
    }
}

fn need(segment: Segment) -> &'static [&'static str] {
    match segment {
        Segment::Offices => &[
            "Open floor for 60 people. Calls can be heard everywhere, and two teams have asked to move.",
            "Four meeting rooms with glass walls. You can follow every meeting from the corridor.",
            "They move to a new floor in spring and want booths from the first day.",
        ],
        Segment::Schools => &[
            "The canteen is so loud that children do not want to eat there.",
            "Twelve classrooms in an old building with high ceilings. Teachers lose their voice.",
            "The sports hall is used for exams, and nobody can hear the instructions.",
        ],
        Segment::Restaurants => &[
            "Guests write about the noise in every second review.",
            "Concrete floor, open kitchen, 90 seats. After eight nobody can talk.",
            "They open a second place and do not want to make the same mistake again.",
        ],
        Segment::Studios => &[
            "The control room has too much bass in one corner. Mixes come out thin.",
            "A tram line runs behind the wall. They stop recording every nine minutes.",
            "Two podcast rooms in a former shop, both with an echo.",
        ],
        Segment::Hotels => &[
            "Guests hear the lift and the doors at night. 34 rooms on two floors.",
            "The breakfast room is under a glass roof and very loud.",
            "They renovate one floor after the other and want quiet doors in all rooms.",
        ],
    }
}

/// What a customer of this kind buys: a product and the least and the most of it.
fn basket(segment: Segment) -> &'static [(usize, i64, i64)] {
    match segment {
        Segment::Offices => &[(4, 1, 6), (5, 0, 2), (1, 40, 200), (0, 20, 120), (9, 1, 5)],
        Segment::Schools => &[(0, 80, 380), (2, 20, 90), (8, 1, 2), (9, 3, 9)],
        Segment::Restaurants => &[(1, 40, 140), (2, 12, 46), (3, 10, 60), (9, 1, 3)],
        Segment::Studios => &[(7, 8, 32), (0, 30, 130), (6, 1, 5), (8, 1, 1), (9, 1, 4)],
        Segment::Hotels => &[(6, 6, 30), (0, 30, 160), (3, 30, 180), (8, 1, 1), (9, 2, 8)],
    }
}

const LOST: &[&str] = &[
    "Too expensive",
    "They bought from somebody else",
    "The building work was moved to next year",
    "Nobody answered any more",
    "They do it themselves",
];

fn next_steps(stage: Stage) -> &'static [&'static str] {
    match stage {
        Stage::Talk => &["Call back about the building plans", "Send two pictures of a room like theirs"],
        Stage::Survey => &["Measure the rooms", "Send the results of the survey"],
        Stage::Proposal => &["Go through the proposal together", "Ask who signs, and when", "Send the proposal with the smaller option"],
        _ => &["Get the signature", "Agree on the days for the fitting", "Send the final contract"],
    }
}

fn said(kind: DoingKind) -> &'static [&'static str] {
    match kind {
        DoingKind::Call => &[
            "Talked about the rooms and the budget. They want to decide this quarter.",
            "Short call. The boss has to see the numbers first.",
            "They asked for a date for the fitting.",
            "Price is fine, they compare with one other company.",
        ],
        DoingKind::Meeting => {
            &["Walked through all rooms and took measures.", "Showed the samples. They like the grey felt.", "Met the person who signs."]
        }
        DoingKind::Email => &[
            "Sent the measurements and three pictures.",
            "Answered the questions about fire safety.",
            "Sent the list of customers like them.",
        ],
        _ => &["The door on the second floor is too narrow for a pod.", "They are closed on Mondays, good for fitting."],
    }
}

struct Buyer {
    name: String,
    contact: String,
    role: &'static str,
    email: String,
    city: &'static str,
    segment: Segment,
}

struct Maker {
    dice: Dice,
    used: HashSet<String>,
    deals: Vec<deals::Model>,
    lines: Vec<deal_lines::Model>,
    doings: Vec<doings::Model>,
}

impl Maker {
    fn buyer(&mut self, segment: Segment) -> Buyer {
        let d = &mut self.dice;
        let name = loop {
            let name = format!("{} {}", d.pick(PLACES), d.pick(kinds(segment)));
            if self.used.insert(name.clone()) {
                break name;
            }
            if self.used.len() > 700 {
                break format!("{name} {}", self.used.len());
            }
        };
        let first = d.pick(FIRST);
        Buyer {
            contact: format!("{first} {}", d.pick(LAST)),
            role: d.pick(roles(segment)),
            email: format!("{}@{}.test", first.to_lowercase(), crate::paper::file_name(&name)),
            city: d.pick(TOWNS),
            segment,
            name,
        }
    }

    /// An hour of a working day. Never in the future.
    fn hour(&mut self, day: NaiveDate) -> DateTime<Utc> {
        // Saturday and Sunday go to any day of the week before them.
        let after_friday = i64::from(day.weekday().num_days_from_monday()) - 4;
        let day = if weekend(day) { day - Duration::days(after_friday + self.dice.from(0, 4)) } else { day };
        (midnight(day) + Duration::minutes(self.dice.from(8 * 60, 17 * 60))).min(Utc::now() - Duration::minutes(3))
    }

    fn did(&mut self, at: DateTime<Utc>, person: Uuid, deal: Option<Uuid>, lead: Option<Uuid>, kind: DoingKind, text: String) {
        self.doings.push(doings::Model { id: Uuid::new_v4(), at, person_id: person, deal_id: deal, lead_id: lead, kind, text });
    }

    /// Calls and meetings in the days before `until`.
    fn work(&mut self, person: Uuid, deal: Option<Uuid>, lead: Option<Uuid>, since: NaiveDate, until: NaiveDate, times: i64) {
        for _ in 0..times {
            let kind = self.dice.pick(&[
                DoingKind::Call,
                DoingKind::Call,
                DoingKind::Call,
                DoingKind::Meeting,
                DoingKind::Email,
                DoingKind::Email,
                DoingKind::Note,
            ]);
            let day = since + Duration::days(self.dice.from(0, (until - since).num_days().max(0)));
            let (mut at, text) = (self.hour(day), self.dice.pick(said(kind)));
            if at < midnight(since) {
                // The weekend was moved to before the deal was there: the first working day of the deal, then.
                at = (midnight(workday_since(since, since)) + Duration::hours(9)).min(Utc::now() - Duration::minutes(3));
            }
            self.did(at, person, deal, lead, kind, text.into());
        }
    }

    /// Adds a deal and returns its value.
    fn deal(&mut self, owner: Uuid, stage: Stage, made: NaiveDate, on: NaiveDate) -> i64 {
        let segment = self.dice.pick(&[
            Segment::Offices,
            Segment::Offices,
            Segment::Schools,
            Segment::Schools,
            Segment::Restaurants,
            Segment::Studios,
            Segment::Hotels,
        ]);
        let buyer = self.buyer(segment);
        let id = Uuid::new_v4();
        let mut place = 0;
        let mut value = Vec::new();
        for &(product, least, most) in basket(segment) {
            let qty = self.dice.from(least, most) as i32;
            if qty > 0 {
                let p = PRODUCTS[product];
                self.lines.push(deal_lines::Model {
                    id: Uuid::new_v4(),
                    deal_id: id,
                    place,
                    name: p.name.into(),
                    qty,
                    unit_cents: p.cents,
                });
                value.push((qty, p.cents));
                place += 1;
            }
        }
        let discount_bp = self.dice.pick(&[0, 0, 0, 0, 500, 500, 1_000]);
        let cents = total(value, discount_bp);
        let closed_at = (!stage.open()).then(|| self.hour(on));
        let lost_why = (stage == Stage::Lost).then(|| self.dice.pick(LOST).to_string());
        match (stage, closed_at, &lost_why) {
            (Stage::Won, Some(at), _) => self.did(at, owner, Some(id), None, DoingKind::Won, format!("Won at {}", usd(cents))),
            (_, Some(at), Some(why)) => self.did(at, owner, Some(id), None, DoingKind::Lost, format!("Lost: {why}")),
            _ => {}
        }
        let (next_step, next_on) = if stage.open() {
            (self.dice.pick(next_steps(stage)).to_string(), Some(today() + Duration::days(self.dice.from(0, 9))))
        } else {
            (String::new(), None)
        };
        let made_at = self.hour(made);
        self.deals.push(deals::Model {
            id,
            number: 0, // given at the end, in the order they were made
            name: buyer.name,
            contact: buyer.contact,
            contact_role: buyer.role.into(),
            email: buyer.email,
            city: buyer.city.into(),
            segment,
            source: self.dice.pick(Source::ALL),
            owner_id: owner,
            stage,
            cents,
            discount_bp,
            closes_on: on,
            closed_at,
            lost_why,
            next_step,
            next_on,
            made_at,
            touched_at: closed_at.unwrap_or(made_at),
        });
        cents
    }
}

fn weekend(day: NaiveDate) -> bool {
    matches!(day.weekday(), Weekday::Sat | Weekday::Sun)
}

/// The day itself, or the Friday before a weekend.
fn workday(day: NaiveDate) -> NaiveDate {
    match day.weekday() {
        Weekday::Sat => day - Duration::days(1),
        Weekday::Sun => day - Duration::days(2),
        _ => day,
    }
}

/// The same, but never before `first`: a win on the first Sunday of a quarter goes to the Monday, not to the quarter before.
fn workday_since(first: NaiveDate, day: NaiveDate) -> NaiveDate {
    let friday = workday(day);
    if friday >= first { friday } else { friday + Duration::days(3) }
}

pub async fn is_empty(db: &impl ConnectionTrait) -> Result<bool, DbErr> {
    Ok(company::Entity::find().count(db).await? == 0)
}

pub async fn clear(db: &impl ConnectionTrait) -> Result<(), DbErr> {
    db.execute_unprepared("TRUNCATE company, people, quotas, sessions, tries, deals, deal_lines, leads, doings, watches, notices").await?;
    db.execute_unprepared("ALTER SEQUENCE deal_numbers RESTART").await?;
    Ok(())
}

pub async fn fill(db: &impl ConnectionTrait, password: &str) -> Result<(), DbErr> {
    let (now, today) = (Utc::now(), today());
    // The business year starts in two months. So today is in the middle month of the last quarter.
    let year_starts = (today.month() + 1) % 12 + 1;
    let quarter = Quarter::of(today, year_starts);
    company::Model { id: 1, name: "Hushwood".into(), year_starts: year_starts as i32, made_at: now }.into_active_model().insert(db).await?;

    let plain = password.to_string();
    let hash = tokio::task::spawn_blocking(move || secrets::hash_password(&plain)).await.expect("hashing does not panic");
    // Name, what they sell in a quarter, how they did in the last four (percent, the newest first), and where they are now.
    type Seller = (&'static str, &'static str, i64, [i64; 4], i64);
    let sellers: [Seller; 6] = [
        ("Tomas Lind", "Senior sales rep", 42_000_000, [112, 96, 104, 88], 88),
        ("Amina Diallo", "Senior sales rep", 40_000_000, [97, 118, 92, 101], 79),
        ("Jonas Weber", "Sales rep", 34_000_000, [84, 91, 107, 79], 61),
        ("Priya Nair", "Sales rep", 36_000_000, [103, 88, 76, 95], 104),
        ("Leo Marchetti", "Sales rep", 30_000_000, [71, 93, 82, 64], 43),
        ("Grace Osei", "Junior sales rep", 22_000_000, [92, 61, 0, 0], 57),
    ];
    let mut dice = Dice(5200);
    let mut team = vec![people::Model {
        id: Uuid::new_v4(),
        name: "Nadia Berrada".into(),
        email: format!("nadia{DOMAIN}"),
        password_hash: hash.clone(),
        role: Role::Manager,
        title: "Head of sales".into(),
        rate_bp: 0,
        extra_bp: 0,
        quota_cents: 0,
        joined_on: today - Duration::days(1_900),
    }];
    for (n, (name, title, quota, past, _)) in sellers.iter().enumerate() {
        let quarters = past.iter().filter(|&&p| p > 0).count() as i64;
        team.push(people::Model {
            id: Uuid::new_v4(),
            name: name.to_string(),
            email: format!("{}{DOMAIN}", name.split(' ').next().unwrap_or("").to_lowercase()),
            password_hash: hash.clone(),
            role: Role::Rep,
            title: title.to_string(),
            rate_bp: 600,
            extra_bp: 900,
            quota_cents: *quota,
            joined_on: if quarters < 4 {
                quarter.starts - Duration::days(quarters * 91)
            } else {
                today - Duration::days(1_500 - 180 * n as i64)
            },
        });
    }
    let manager = team[0].id;
    let ids: Vec<Uuid> = team[1..].iter().map(|p| p.id).collect();
    people::Entity::insert_many(team.into_iter().map(IntoActiveModel::into_active_model)).exec_without_returning(db).await?;
    // Grace is new, so the quota of this quarter was made smaller.
    quotas::Model { person_id: ids[5], starts_on: quarter.starts, cents: 18_000_000 }.into_active_model().insert(db).await?;

    let mut m = Maker { dice: Dice(dice.next()), used: HashSet::new(), deals: vec![], lines: vec![], doings: vec![] };
    let gone = (today - quarter.starts).num_days();
    for (&owner, (_, _, quota, past, reached)) in ids.iter().zip(&sellers) {
        // Four quarters that are over, and then this one until yesterday.
        let mut q = quarter;
        let mut terms = vec![(q, reached * gone * 100 / 65 / q.days(), gone - 1)];
        for &reached in past {
            q = q.before(year_starts);
            terms.push((q, reached, q.days() - 1));
        }
        for (q, reached, last_day) in terms {
            let target = quota * reached / 100;
            let mut booked = 0;
            while target > 0 && last_day > 0 && booked < target - 1_200_000 {
                let on = workday_since(q.starts, q.starts + Duration::days(m.dice.from(1.min(last_day), last_day)));
                let made = workday(on - Duration::days(m.dice.from(18, 74)));
                let stage = if m.dice.from(1, 100) <= 40 { Stage::Lost } else { Stage::Won };
                let cents = m.deal(owner, stage, made, on);
                let id = m.deals.last().expect("a deal was just made").id;
                if stage == Stage::Won {
                    booked += cents;
                }
                if q == quarter {
                    let times = m.dice.from(2, 5);
                    m.work(owner, Some(id), None, made.max(q.starts), on, times);
                }
            }
        }
        // What is open now.
        for stage in [Stage::Talk, Stage::Talk, Stage::Survey, Stage::Survey, Stage::Proposal, Stage::Proposal, Stage::Terms] {
            let (soon, far) = match stage {
                Stage::Terms => (3, 24),
                Stage::Proposal => (6, 42),
                Stage::Survey => (18, 75),
                _ => (30, 110),
            };
            let closes = workday(today + Duration::days(m.dice.from(soon, far)));
            let made = workday(today - Duration::days(m.dice.from(12, 50)));
            m.deal(owner, stage, made, closes);
            let (n, times) = (m.deals.len() - 1, m.dice.from(1, 5));
            // Some deals wait for somebody to call.
            let quiet = if m.dice.one_in(6) { m.dice.from(15, 27) } else { m.dice.from(0, 8) };
            let last = (today - Duration::days(quiet)).max(made);
            m.work(owner, Some(m.deals[n].id), None, made, last, times);
            // The last word is the last thing that is written down.
            let word = m.hour(workday_since(made, last));
            m.deals[n].touched_at = word;
            if let Some(d) = m.doings.last_mut() {
                d.at = word;
            }
        }
    }
    // Three deals should have been closed by now.
    let open: Vec<usize> = (0..m.deals.len()).filter(|&n| matches!(m.deals[n].stage, Stage::Terms | Stage::Proposal)).collect();
    for n in [open[1], open[6], open[13]] {
        m.deals[n].closes_on = today - Duration::days(m.dice.from(2, 9));
        m.deals[n].next_on = Some(today - Duration::days(1));
    }

    m.deals.sort_by_key(|d| (d.made_at, d.id));
    for (n, d) in m.deals.iter_mut().enumerate() {
        d.number = 1001 + n as i32;
    }
    let next = 1001 + m.deals.len();

    // People who asked in the last weeks.
    let mut all_leads = Vec::new();
    for n in 0..46_i64 {
        let segment = m.dice.pick(Segment::ALL);
        let buyer = m.buyer(segment);
        let status = match n {
            0..17 => LeadStatus::New,
            17..28 => LeadStatus::Tried,
            28..40 => LeadStatus::Talking,
            _ => LeadStatus::Dropped,
        };
        let made = workday(today - Duration::days(if status == LeadStatus::New { m.dice.from(0, 9) } else { m.dice.from(5, 48) }));
        let owner = if status == LeadStatus::New && n < 12 { None } else { Some(m.dice.pick(&ids)) };
        let id = Uuid::new_v4();
        let mut touched_at = None;
        if let Some(owner) = owner.filter(|_| status != LeadStatus::New) {
            let last = (made + Duration::days(m.dice.from(1, 12))).min(today);
            if status == LeadStatus::Tried {
                let at = m.hour(last);
                m.did(at, owner, None, Some(id), DoingKind::Call, "No answer. Left a message.".into());
            } else {
                let times = m.dice.from(1, 3);
                m.work(owner, None, Some(id), made, last, times);
            }
            touched_at = m.doings.iter().filter(|d| d.lead_id == Some(id)).map(|d| d.at).max();
            if status == LeadStatus::Dropped {
                let at = m.hour(last);
                m.did(at, owner, None, Some(id), DoingKind::Note, "Dropped: the landlord does not allow changes".into());
                touched_at = touched_at.max(Some(at));
            }
        }
        let guess = basket(segment).iter().map(|&(p, least, most)| PRODUCTS[p].cents * (least + most) / 2).sum::<i64>()
            * m.dice.from(60, 130)
            / 100;
        all_leads.push(leads::Model {
            id,
            company: buyer.name,
            contact: buyer.contact,
            contact_role: buyer.role.into(),
            email: buyer.email,
            phone: format!("+351 555 {:03} {:03}", m.dice.from(100, 999), m.dice.from(100, 999)),
            city: buyer.city.into(),
            segment: buyer.segment,
            source: m.dice.pick(Source::ALL),
            status,
            need: m.dice.pick(need(segment)).into(),
            rooms: m.dice.from(1, 24) as i32,
            guess_cents: guess / 100_000 * 100_000,
            owner_id: owner,
            deal_id: None,
            made_at: m.hour(made),
            touched_at,
        });
    }

    // What is under the bell when somebody comes in for the first time.
    let name = |id: Uuid| ids.iter().position(|&i| i == id).map_or("Somebody", |n| sellers[n].0);
    let mut won: Vec<&deals::Model> = m.deals.iter().filter(|d| d.stage == Stage::Won).collect();
    won.sort_by_key(|d| std::cmp::Reverse(d.closed_at));
    let mut bell = Vec::new();
    for (n, d) in won.iter().take(6).enumerate() {
        let at = d.closed_at.unwrap_or(now);
        for person in std::iter::once(manager).chain(ids.iter().copied()).filter(|&p| p != d.owner_id) {
            bell.push(notices::Model {
                id: Uuid::new_v4(),
                person_id: person,
                at,
                title: format!("{} won {}", name(d.owner_id), d.name),
                text: usd(d.cents),
                link: format!("/pipeline?deal={}", d.id),
                read_at: (n > 1).then_some(at),
            });
        }
    }
    let watched = m
        .deals
        .iter()
        .filter(|d| d.stage == Stage::Terms)
        .take(2)
        .map(|d| watches::Model { person_id: manager, deal_id: d.id }.into_active_model());
    let watched: Vec<_> = watched.collect();

    deals::Entity::insert_many(m.deals.into_iter().map(IntoActiveModel::into_active_model)).exec_without_returning(db).await?;
    for part in m.lines.chunks(2_000) {
        deal_lines::Entity::insert_many(part.iter().cloned().map(IntoActiveModel::into_active_model)).exec_without_returning(db).await?;
    }
    leads::Entity::insert_many(all_leads.into_iter().map(IntoActiveModel::into_active_model)).exec_without_returning(db).await?;
    for part in m.doings.chunks(2_000) {
        doings::Entity::insert_many(part.iter().cloned().map(IntoActiveModel::into_active_model)).exec_without_returning(db).await?;
    }
    notices::Entity::insert_many(bell.into_iter().map(IntoActiveModel::into_active_model)).exec_without_returning(db).await?;
    watches::Entity::insert_many(watched).exec_without_returning(db).await?;
    db.execute_unprepared(&format!("SELECT setval('deal_numbers', {next}, false)")).await?;
    Ok(())
}
