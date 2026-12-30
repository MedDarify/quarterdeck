//! The whole server against a real database: DATABASE_URL="postgres://…" cargo test
//! Every test makes a database of its own and removes it, so they can run side by side.
use crate::config::Config;
use crate::live::{self, News};
use crate::state::App;
use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use http_body_util::BodyExt;
use sea_orm::{ConnectionTrait, Database};
use serde_json::{Value, json};
use tokio::sync::{broadcast, watch};
use tower::ServiceExt;

const PASSWORD: &str = "for-tests-only";

struct World {
    web: Router,
    app: App,
    _stop: watch::Sender<bool>,
    admin: String,
    name: String,
}

/// None when there is no database to test with.
async fn world() -> Option<World> {
    let Ok(admin) = std::env::var("DATABASE_URL") else {
        eprintln!("skipped: DATABASE_URL is not set");
        return None;
    };
    let name = format!("test_{}", uuid::Uuid::new_v4().simple());
    Database::connect(&admin).await.unwrap().execute_unprepared(&format!("CREATE DATABASE {name}")).await.unwrap();
    let url = format!("{}/{name}", admin.rsplit_once('/').unwrap().0);
    let config = Config { database_url: url.clone(), port: 0, cookie_secure: false, demo_password: Some(PASSWORD.into()) };
    let db = Database::connect(&url).await.unwrap();
    crate::prepare(&db, &config).await.unwrap();
    let (_stop, stopping) = watch::channel(false);
    let app = App { db, config: config.into(), news: broadcast::channel(64).0, stopping };
    Some(World { web: crate::routes::all(app.clone()), app, _stop, admin, name })
}

impl World {
    async fn end(self) {
        self.app.db.close().await.unwrap();
        Database::connect(&self.admin)
            .await
            .unwrap()
            .execute_unprepared(&format!("DROP DATABASE {} WITH (FORCE)", self.name))
            .await
            .unwrap();
    }

    async fn raw(&self, cookie: &str, method: &str, path: &str, body: Value) -> (StatusCode, Option<String>, Vec<u8>) {
        let ask = Request::builder()
            .method(method)
            .uri(format!("/api{path}"))
            .header(header::COOKIE, cookie)
            .header(header::CONTENT_TYPE, "application/json");
        let body = if body.is_null() { Body::empty() } else { Body::from(body.to_string()) };
        let answer = self.web.clone().oneshot(ask.body(body).unwrap()).await.unwrap();
        let cookie = answer.headers().get(header::SET_COOKIE).map(|c| c.to_str().unwrap().split(';').next().unwrap().to_string());
        (answer.status(), cookie, answer.into_body().collect().await.unwrap().to_bytes().to_vec())
    }

    async fn ask(&self, cookie: &str, method: &str, path: &str, body: Value) -> (StatusCode, Value) {
        let (status, _, bytes) = self.raw(cookie, method, path, body).await;
        (status, serde_json::from_slice(&bytes).unwrap_or_else(|_| panic!("{method} {path}: {}", String::from_utf8_lossy(&bytes))))
    }

    async fn ok(&self, cookie: &str, method: &str, path: &str, body: Value) -> Value {
        let (status, value) = self.ask(cookie, method, path, body).await;
        assert_eq!(status, StatusCode::OK, "{method} {path}: {value}");
        value
    }

    async fn get(&self, cookie: &str, path: &str) -> Value {
        self.ok(cookie, "GET", path, Value::Null).await
    }

    async fn enter(&self, name: &str) -> String {
        let (status, cookie, _) =
            self.raw("", "POST", "/session", json!({ "email": format!("{name}@hushwood.test"), "password": PASSWORD })).await;
        assert_eq!(status, StatusCode::OK);
        cookie.unwrap()
    }
}

fn sum(list: &Value, key: &str) -> i64 {
    list.as_array().unwrap().iter().map(|v| v[key].as_i64().unwrap()).sum()
}

fn id_of(start: &Value, first_name: &str) -> String {
    let people = start["people"].as_array().unwrap();
    people.iter().find(|p| p["name"].as_str().unwrap().starts_with(first_name)).unwrap()["id"].as_str().unwrap().into()
}

fn new_deal(owner: &str, closes: &Value) -> Value {
    json!({ "leadId": null, "name": "Quiet Corner Library", "contact": "Ada Dahl", "contactRole": "", "email": "ada@library.test", "city": "Cork", "segment": "schools",
        "source": "referral", "ownerId": owner, "closesOn": closes, "discountBp": 500, "lines": [{ "name": "Wall panel", "qty": 10, "cents": 8_900 }, { "name": "Fitting", "qty": 1, "cents": 78_000 }] })
}

#[tokio::test]
async fn nobody_comes_in_without_an_account() {
    let Some(w) = world().await else { return };
    for (method, path) in [
        ("GET", "/start"),
        ("GET", "/report"),
        ("GET", "/deals"),
        ("GET", "/leads"),
        ("GET", "/notices"),
        ("GET", "/live"),
        ("GET", "/search?q=a"),
        ("GET", "/papers/report.pdf"),
        ("POST", "/sample"),
    ] {
        let (status, cookie, _) = w.raw("quarterdeck=made-up", method, path, Value::Null).await;
        // The browser is told to forget the cookie, or it would never show the front page again.
        assert_eq!((status, cookie.as_deref()), (StatusCode::UNAUTHORIZED, Some("quarterdeck=")), "{path}");
    }
    assert_eq!(w.raw("", "GET", "/ready", Value::Null).await.0, StatusCode::OK);
    let wrong = json!({ "email": "nadia@hushwood.test", "password": "wrong" });
    for _ in 0..8 {
        let (status, body) = w.ask("", "POST", "/session", wrong.clone()).await;
        assert_eq!((status, &body["field"]), (StatusCode::UNPROCESSABLE_ENTITY, &json!("password")));
    }
    assert_eq!(w.ask("", "POST", "/session", wrong).await.0, StatusCode::TOO_MANY_REQUESTS);
    let me = w.enter("tomas").await;
    w.ok(&me, "DELETE", "/session", Value::Null).await;
    assert_eq!(w.ask(&me, "GET", "/start", Value::Null).await.0, StatusCode::UNAUTHORIZED);
    w.end().await;
}

#[tokio::test]
async fn the_figures_agree_everywhere() {
    let Some(w) = world().await else { return };
    let me = w.enter("nadia").await;
    let start = w.get(&me, "/start").await;
    assert_eq!(start["quarters"].as_array().unwrap().len(), 5);
    for q in start["quarters"].as_array().unwrap() {
        let quarter = q["starts"].as_str().unwrap();
        let r = w.get(&me, &format!("/report?quarter={quarter}")).await;
        let booked = r["booked"].as_i64().unwrap();
        assert!(booked > 0, "{quarter}");
        for list in ["months", "segments", "people"] {
            assert_eq!(sum(&r[list], "booked"), booked, "{list} in {quarter}");
        }
        assert_eq!(sum(&r["wins"], "cents"), booked);
        let (mut alone, mut paid) = (0, 0);
        for p in r["people"].as_array().unwrap() {
            let id = p["id"].as_str().unwrap();
            alone += w.get(&me, &format!("/report?quarter={quarter}&who={id}")).await["booked"].as_i64().unwrap();
            let s = w.get(&me, &format!("/people/{id}/statement?quarter={quarter}")).await;
            assert_eq!((&s["booked"], &s["commission"]), (&p["booked"], &p["commission"]));
            assert_eq!(sum(&s["deals"], "commission"), s["commission"].as_i64().unwrap());
            paid += s["commission"].as_i64().unwrap();
        }
        assert_eq!((alone, paid), (booked, sum(&r["people"], "commission")));
        let deals = w.get(&me, &format!("/deals?quarter={quarter}")).await;
        let won = deals.as_array().unwrap().iter().filter(|d| d["stage"] == "won").map(|d| d["cents"].as_i64().unwrap()).sum::<i64>();
        assert_eq!(won, booked);
    }
    assert_eq!(w.ask(&me, "GET", "/report?quarter=2020-01-02", Value::Null).await.0, StatusCode::BAD_REQUEST);
    w.end().await;
}

#[tokio::test]
async fn a_deal_from_the_first_talk_to_the_win() {
    let Some(w) = world().await else { return };
    let (nadia, tomas, amina) = (w.enter("nadia").await, w.enter("tomas").await, w.enter("amina").await);
    let start = w.get(&tomas, "/start").await;
    let me = id_of(&start, "Tomas");
    let before = w.get(&tomas, "/report").await["booked"].as_i64().unwrap();

    let (status, body) = w.ask(&tomas, "POST", "/deals", new_deal(&me, &json!("2020-01-01"))).await;
    assert_eq!((status, &body["field"]), (StatusCode::UNPROCESSABLE_ENTITY, &json!("closesOn")));
    let page = w.ok(&tomas, "POST", "/deals", new_deal(&me, &start["today"])).await;
    let deal = &page["deal"];
    assert_eq!((&deal["cents"], &deal["weighted"], &deal["stage"]), (&json!(158_650), &json!(15_865), &json!("talk"))); // 167000 less 5%
    let id = deal["id"].as_str().unwrap();
    let at = |rest: &str| format!("/deals/{id}{rest}");

    // Somebody else can look, but not touch.
    assert_eq!(w.get(&amina, &at("")).await["mayChange"], false);
    assert_eq!(w.ask(&amina, "POST", &at("/stage"), json!({ "from": "talk", "to": "won" })).await.0, StatusCode::FORBIDDEN);
    // A rep gives ten percent at most, a manager more.
    assert_eq!(w.ask(&tomas, "PUT", &at(""), json!({ "discountBp": 2_000 })).await.1["field"], "discountBp");
    assert_eq!(w.ok(&nadia, "PUT", &at(""), json!({ "discountBp": 2_000 })).await["deal"]["cents"], 133_600);
    // The rep can still change the lines, with the discount the manager gave.
    let page = w
        .ok(
            &tomas,
            "PUT",
            &at(""),
            json!({ "lines": [{ "name": "Pod", "qty": 2, "cents": 100_000 }], "next": { "text": "Call Ada", "on": start["today"] } }),
        )
        .await;
    assert_eq!((&page["deal"]["cents"], &page["deal"]["nextStep"]), (&json!(160_000), &json!("Call Ada")));

    w.ok(&nadia, "PUT", &at("/watch"), json!({ "on": true })).await;
    w.ok(&nadia, "PUT", &at("/watch"), json!({ "on": true })).await;
    w.ok(&tomas, "POST", &at("/stage"), json!({ "from": "talk", "to": "terms" })).await;
    assert_eq!(w.get(&nadia, "/notices").await[0]["text"], "Moved from first talk to terms");
    let (status, body) = w.ask(&tomas, "POST", &at("/stage"), json!({ "from": "talk", "to": "survey" })).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert!(body["message"].as_str().unwrap().contains("\"Terms\""));
    assert_eq!(w.ask(&tomas, "POST", &at("/stage"), json!({ "from": "terms", "to": "lost" })).await.1["field"], "why");

    w.ok(&tomas, "POST", &at("/stage"), json!({ "from": "terms", "to": "won" })).await;
    assert_eq!(w.get(&tomas, "/report").await["booked"].as_i64().unwrap(), before + 160_000);
    assert_eq!(w.get(&amina, "/notices").await[0]["title"], "Tomas Lind won Quiet Corner Library");
    assert_eq!(w.ask(&tomas, "PUT", &at(""), json!({ "discountBp": 0 })).await.0, StatusCode::CONFLICT);
    assert_eq!(w.ask(&tomas, "POST", &at("/stage"), json!({ "from": "won", "to": "terms" })).await.0, StatusCode::FORBIDDEN);
    w.ok(&nadia, "POST", &at("/stage"), json!({ "from": "won", "to": "terms" })).await;
    assert_eq!(w.get(&tomas, "/report").await["booked"].as_i64().unwrap(), before);
    assert_eq!(w.get(&tomas, "/search?q=quiet%20corner").await["deals"][0]["title"], "Quiet Corner Library");
    assert_eq!(w.get(&tomas, "/search?q=%25").await["deals"], json!([]));
    w.end().await;
}

#[tokio::test]
async fn leads_are_handed_out_and_taken_back() {
    let Some(w) = world().await else { return };
    let (nadia, tomas) = (w.enter("nadia").await, w.enter("tomas").await);
    let start = w.get(&nadia, "/start").await;
    let (t, a) = (id_of(&start, "Tomas"), id_of(&start, "Amina"));
    let leads = w.get(&nadia, "/leads").await;
    let free: Vec<&str> = leads.as_array().unwrap().iter().filter(|l| l["ownerId"].is_null()).map(|l| l["id"].as_str().unwrap()).collect();
    assert!(free.len() >= 4);
    let give = |ids: &[&str], who: &Value| json!(ids.iter().map(|id| json!({ "leadId": id, "ownerId": who })).collect::<Vec<_>>());

    let before = w.ok(&nadia, "PUT", "/leads/owners", give(&free[..3], &json!(t))).await;
    assert_eq!(before.as_array().unwrap().len(), 3);
    assert_eq!(w.get(&tomas, "/notices").await[0]["title"], "3 new leads for you");
    w.ok(&nadia, "PUT", "/leads/owners", before).await; // undo
    let owner = |all: &Value, id: &str| all.as_array().unwrap().iter().find(|l| l["id"] == id).unwrap()["ownerId"].clone();
    assert_eq!(owner(&w.get(&nadia, "/leads").await, free[0]), Value::Null);

    // A rep takes a free one, but cannot give it to somebody else.
    w.ok(&tomas, "PUT", "/leads/owners", give(&free[..1], &json!(t))).await;
    assert_eq!(w.ask(&tomas, "PUT", "/leads/owners", give(&free[..1], &json!(a))).await.0, StatusCode::FORBIDDEN);
    let nobody = json!(start["me"]["id"]);
    assert_eq!(w.ask(&nadia, "PUT", "/leads/owners", give(&free[..1], &nobody)).await.1["field"], "ownerId");
    assert_eq!(owner(&w.get(&nadia, "/leads").await, free[0]), json!(t));

    let at = |rest: &str| format!("/leads/{}{rest}", free[0]);
    assert_eq!(
        w.ok(&tomas, "POST", &at("/doings"), json!({ "kind": "call", "text": "No answer", "reached": false })).await["lead"]["status"],
        "tried"
    );
    assert_eq!(
        w.ok(&tomas, "POST", &at("/doings"), json!({ "kind": "call", "text": "Good talk", "reached": true })).await["lead"]["status"],
        "talking"
    );
    let mut deal = new_deal(&t, &start["today"]);
    deal["leadId"] = json!(free[0]);
    let page = w.ok(&tomas, "POST", "/deals", deal.clone()).await;
    assert_eq!(page["doings"].as_array().unwrap().len(), 3); // two calls and "opened"
    assert_eq!(w.ask(&tomas, "POST", "/deals", deal).await.0, StatusCode::CONFLICT);
    let lead = w.get(&tomas, &at("")).await;
    assert_eq!((&lead["lead"]["status"], &lead["lead"]["dealId"]), (&json!("deal"), &page["deal"]["id"]));
    w.end().await;
}

#[tokio::test]
async fn people_quotas_and_papers() {
    let Some(w) = world().await else { return };
    let (nadia, tomas) = (w.enter("nadia").await, w.enter("tomas").await);
    let start = w.get(&nadia, "/start").await;
    let (t, a, quarter) = (id_of(&start, "Tomas"), id_of(&start, "Amina"), &start["quarters"][0]["starts"]);
    let quota = json!({ "quarter": quarter, "cents": 50_000_000 });
    assert_eq!(w.ask(&tomas, "PUT", &format!("/people/{t}/quota"), quota.clone()).await.0, StatusCode::FORBIDDEN);
    w.ok(&nadia, "PUT", &format!("/people/{t}/quota"), quota.clone()).await;
    w.ok(&nadia, "PUT", &format!("/people/{t}/quota"), quota).await;
    assert_eq!(w.get(&tomas, &format!("/people/{t}/statement")).await["quota"], 50_000_000);
    assert_eq!(
        w.ask(&nadia, "PUT", &format!("/people/{t}/quota"), json!({ "quarter": start["quarters"][1]["starts"], "cents": 50_000_000 }))
            .await
            .0,
        StatusCode::CONFLICT
    );
    assert_eq!(w.ask(&tomas, "GET", &format!("/people/{a}/statement"), Value::Null).await.0, StatusCode::FORBIDDEN);
    let report = w.get(&tomas, "/report").await;
    let seen = report["people"].as_array().unwrap().iter().filter(|p| !p["commission"].is_null()).count();
    assert_eq!(seen, 1, "a rep sees only their own commission");
    assert_eq!(w.get(&nadia, "/people/work").await.as_array().unwrap().len(), 6);

    let new = json!({ "name": "Sam Reed", "email": "Sam@Hushwood.test", "title": "Sales rep", "quota": 20_000_000 });
    assert_eq!(w.ask(&tomas, "POST", "/people", new.clone()).await.0, StatusCode::FORBIDDEN);
    let first = w.ok(&nadia, "POST", "/people", new.clone()).await;
    assert_eq!(w.raw("", "POST", "/session", json!({ "email": first["email"], "password": first["password"] })).await.0, StatusCode::OK);
    assert_eq!(w.ask(&nadia, "POST", "/people", new).await.1["field"], "email");

    let deal = &w.get(&nadia, "/deals").await[0]["id"].as_str().unwrap().to_string();
    let lead = &w.get(&nadia, "/leads").await[0]["id"].as_str().unwrap().to_string();
    for path in [
        "report".to_string(),
        format!("report?who={t}"),
        format!("brief?lead={lead}"),
        format!("proposal?deal={deal}"),
        format!("commission?who={t}"),
    ] {
        let paper = w.get(&nadia, &format!("/papers/{path}")).await;
        assert_eq!(paper["company"], "Hushwood");
        let (kind, rest) = path.split_once('?').unwrap_or((&path, ""));
        let (status, _, pdf) = w.raw(&nadia, "GET", &format!("/papers/{kind}.pdf?{rest}"), Value::Null).await;
        assert!(status == StatusCode::OK && pdf.starts_with(b"%PDF-"), "{path}");
    }
    assert_eq!(w.ask(&tomas, "GET", &format!("/papers/commission?who={a}"), Value::Null).await.0, StatusCode::FORBIDDEN);
    assert_eq!(w.ask(&nadia, "GET", "/papers/novel", Value::Null).await.0, StatusCode::NOT_FOUND);

    // A fresh sample has the old accounts and none of the changes.
    assert_eq!(w.ask(&tomas, "POST", "/sample", Value::Null).await.0, StatusCode::FORBIDDEN);
    let (status, cookie, _) = w.raw(&nadia, "POST", "/sample", Value::Null).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(w.get(&cookie.unwrap(), "/start").await["people"].as_array().unwrap().len(), 7);
    assert_eq!(w.ask(&nadia, "GET", "/start", Value::Null).await.0, StatusCode::UNAUTHORIZED);
    w.end().await;
}

#[tokio::test]
async fn news_goes_through_the_database() {
    let Some(w) = world().await else { return };
    let line = tokio::spawn(live::listen(w.app.clone()));
    let mut news = w.app.news.subscribe();
    let by = uuid::Uuid::new_v4();
    // It takes a moment until the line is open.
    let heard = async {
        loop {
            live::tell(&w.app.db, &News::changed(by, &[live::Tag::Deal])).await.unwrap();
            if let Ok(Ok(n)) = tokio::time::timeout(std::time::Duration::from_millis(200), news.recv()).await {
                break n;
            }
        }
    };
    let n = tokio::time::timeout(std::time::Duration::from_secs(8), heard).await.expect("the news arrives");
    assert_eq!((n.by, n.tags), (by, vec![live::Tag::Deal]));
    line.abort();
    w.end().await;
}
