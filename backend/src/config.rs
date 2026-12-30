use std::env;

pub struct Config {
    pub database_url: String,
    pub port: u16,
    pub cookie_secure: bool,
    /// The password of all sample accounts. Without it there is no sample company, and nobody can start it again.
    pub demo_password: Option<String>,
}

fn var(name: &str) -> Option<String> {
    env::var(name).ok().filter(|v| !v.is_empty())
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        // Kubernetes gives the password on its own, from the secret.
        let database_url = match (var("DATABASE_URL"), var("DB_PASSWORD")) {
            (Some(url), _) => url,
            (None, Some(password)) => {
                let part = |name, or: &str| var(name).unwrap_or_else(|| or.into());
                format!(
                    "postgres://{}:{password}@{}:5432/{}",
                    part("DB_USER", "quarterdeck"),
                    part("DB_HOST", "database"),
                    part("DB_NAME", "quarterdeck")
                )
            }
            (None, None) => return Err("Set DATABASE_URL, or DB_PASSWORD".into()),
        };
        let demo_password = var("DEMO_PASSWORD");
        if demo_password.as_ref().is_some_and(|p| p.len() < 8) {
            return Err("DEMO_PASSWORD needs at least 8 characters".into());
        }
        Ok(Self {
            database_url,
            port: var("PORT").map_or(Ok(5200), |p| p.parse()).map_err(|_| "PORT is not a number")?,
            cookie_secure: var("COOKIE_SECURE").as_deref() == Some("true"),
            demo_password,
        })
    }
}
