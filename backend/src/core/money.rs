//! Money is always whole cents.

/// 1848000 becomes "$18,480" and 11950 becomes "$119.50".
pub fn usd(cents: i64) -> String {
    let abs = cents.unsigned_abs();
    let whole = group(abs / 100);
    let sign = if cents < 0 { "-" } else { "" };
    match abs % 100 {
        0 => format!("{sign}${whole}"),
        rest => format!("{sign}${whole}.{rest:02}"),
    }
}

/// Whole dollars, for forecasts.
pub fn usd_round(cents: i64) -> String {
    usd((cents + if cents < 0 { -50 } else { 50 }) / 100 * 100)
}

fn group(n: u64) -> String {
    let s = n.to_string();
    let mut out = String::new();
    for (i, c) in s.chars().enumerate() {
        if i > 0 && (s.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(c);
    }
    out
}

/// `part` of `whole` in hundredths of a percent. Nothing of nothing is nothing.
pub fn share_bp(part: i64, whole: i64) -> i64 {
    if whole <= 0 { 0 } else { (part * 10_000 + whole / 2) / whole }
}

/// 6234 becomes "62%".
pub fn percent(bp: i64) -> String {
    format!("{}%", (bp + 50) / 100)
}

/// What the lines of a deal come to after the discount.
pub fn total(lines: impl IntoIterator<Item = (i32, i64)>, discount_bp: i32) -> i64 {
    let sum: i64 = lines.into_iter().map(|(qty, unit)| i64::from(qty) * unit).sum();
    sum - discount(sum, discount_bp)
}

pub fn discount(sum: i64, discount_bp: i32) -> i64 {
    (sum * i64::from(discount_bp) + 5_000) / 10_000
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_money() {
        assert_eq!(usd(1_848_000), "$18,480");
        assert_eq!(usd(11_950), "$119.50");
        assert_eq!(usd(-5), "-$0.05");
        assert_eq!(usd_round(123_456), "$1,235");
        assert_eq!(usd(12_345_678_900), "$123,456,789");
    }

    #[test]
    fn shares() {
        assert_eq!(percent(share_bp(1, 3)), "33%");
        assert_eq!(share_bp(5, 0), 0);
    }

    #[test]
    fn a_deal_is_its_lines_less_the_discount() {
        assert_eq!(total([(3, 8_900), (1, 65_000)], 0), 91_700);
        assert_eq!(total([(3, 8_900), (1, 65_000)], 1_000), 82_530);
        assert_eq!(total([(1, 333)], 1_500), 283); // 49.95 cents off is 50
    }
}
