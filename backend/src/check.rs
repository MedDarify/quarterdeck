//! Checks what people typed. Each check names the field, so the form can show the message in the right place.
use crate::error::{self, Result};

/// Trimmed text between 1 and `max` letters.
pub fn text(raw: &str, field: &'static str, what: &str, max: usize) -> Result<String> {
    let t = raw.trim();
    match t.chars().count() {
        0 => Err(error::field(field, format!("Enter {what}."))),
        n if n > max => Err(error::field(field, format!("Use up to {max} letters."))),
        _ => Ok(t.into()),
    }
}

/// Text that may be empty.
pub fn maybe(raw: &str, field: &'static str, max: usize) -> Result<String> {
    if raw.trim().is_empty() { Ok(String::new()) } else { text(raw, field, "", max) }
}

pub fn email(raw: &str) -> Result<String> {
    let e = raw.trim().to_lowercase();
    let good = e.len() <= 200
        && !e.contains(char::is_whitespace)
        && e.split_once('@')
            .is_some_and(|(a, b)| !a.is_empty() && b.contains('.') && !b.starts_with('.') && !b.ends_with('.') && !b.contains('@'));
    if good { Ok(e) } else { Err(error::field("email", "Enter an email like name@example.com.")) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn emails() {
        assert_eq!(email(" Ada@Example.com ").unwrap(), "ada@example.com");
        for bad in ["", "ada", "ada@", "@example.com", "ada@example", "a b@example.com", "a@b@c.com", "a@.com"] {
            assert!(email(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn texts() {
        assert_eq!(text("  hello ", "name", "a name", 5).unwrap(), "hello");
        assert_eq!(text(" ", "name", "a name", 5).unwrap_err().message, "Enter a name.");
        assert!(text("hello!", "name", "a name", 5).is_err());
        assert_eq!(maybe("  ", "note", 5).unwrap(), "");
    }
}
