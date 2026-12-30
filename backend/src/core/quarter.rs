//! Business quarters. They do not have to follow the calendar: a business year can start in any month.
use chrono::{Datelike, Months, NaiveDate};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Quarter {
    /// The first day.
    pub starts: NaiveDate,
    pub number: u32,
    /// The calendar year in which the business year began.
    pub year: i32,
}

fn first_of_month(day: NaiveDate) -> NaiveDate {
    day.with_day(1).expect("every month has a first day")
}

impl Quarter {
    /// The quarter a day is in.
    pub fn of(day: NaiveDate, year_starts: u32) -> Self {
        let month = first_of_month(day);
        let since = (day.month() + 12 - year_starts) % 12;
        Self { starts: month - Months::new(since % 3), number: since / 3 + 1, year: (month - Months::new(since)).year() }
    }

    /// The quarter that starts on this day, or None when no quarter does.
    pub fn starting(day: NaiveDate, year_starts: u32) -> Option<Self> {
        Some(Self::of(day, year_starts)).filter(|q| q.starts == day)
    }

    /// The first day after it.
    pub fn after(self) -> NaiveDate {
        self.starts + Months::new(3)
    }

    /// The last day in it.
    pub fn ends(self) -> NaiveDate {
        self.after().pred_opt().expect("there is a day before")
    }

    pub fn days(self) -> i64 {
        (self.after() - self.starts).num_days()
    }

    pub fn has(self, day: NaiveDate) -> bool {
        self.starts <= day && day < self.after()
    }

    pub fn months(self) -> [NaiveDate; 3] {
        [0, 1, 2].map(|n| self.starts + Months::new(n))
    }

    pub fn before(self, year_starts: u32) -> Self {
        Self::of(self.starts - Months::new(3), year_starts)
    }

    /// "Q4 2026"
    pub fn label(self) -> String {
        format!("Q{} {}", self.number, self.year)
    }

    /// "Nov to Jan"
    pub fn span(self) -> String {
        format!("{} to {}", self.starts.format("%b"), self.ends().format("%b"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day(s: &str) -> NaiveDate {
        s.parse().unwrap()
    }

    #[test]
    fn follows_the_calendar_when_the_year_starts_in_january() {
        let q = Quarter::of(day("2026-05-31"), 1);
        assert_eq!((q.starts, q.ends(), q.label().as_str()), (day("2026-04-01"), day("2026-06-30"), "Q2 2026"));
    }

    #[test]
    fn a_year_that_starts_in_february_ends_in_the_next_year() {
        for d in ["2026-11-01", "2026-12-30", "2027-01-31"] {
            let q = Quarter::of(day(d), 2);
            assert_eq!((q.starts, q.number, q.year), (day("2026-11-01"), 4, 2026), "{d}");
        }
        assert_eq!(Quarter::of(day("2027-02-01"), 2).label(), "Q1 2027");
        assert_eq!(Quarter::of(day("2026-12-30"), 2).span(), "Nov to Jan");
    }

    #[test]
    fn quarters_follow_each_other_without_a_gap() {
        for year_starts in 1..=12 {
            let mut q = Quarter::of(day("2027-01-15"), year_starts);
            for _ in 0..8 {
                let before = q.before(year_starts);
                assert_eq!(before.after(), q.starts);
                assert!(before.has(before.ends()) && !before.has(q.starts));
                assert!((89..=92).contains(&q.days()));
                q = before;
            }
        }
    }

    #[test]
    fn only_the_first_day_names_a_quarter() {
        assert!(Quarter::starting(day("2026-11-01"), 2).is_some());
        assert!(Quarter::starting(day("2026-12-01"), 2).is_none());
        assert!(Quarter::starting(day("2026-11-02"), 2).is_none());
    }
}
