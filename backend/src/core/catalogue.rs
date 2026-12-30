//! What the company sells: sound panels, booths and the work around them.
use super::kinds::Segment;
use serde::Serialize;
use ts_rs::TS;

#[derive(Clone, Copy, Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Product {
    pub name: &'static str,
    pub cents: i64,
}

const fn p(name: &'static str, cents: i64) -> Product {
    Product { name, cents }
}

pub const PRODUCTS: &[Product] = &[
    p("Wall panel, felt, 60 by 120 cm", 8_900),
    p("Ceiling baffle, 120 cm", 6_400),
    p("Ceiling cloud, round, 90 cm", 14_800),
    p("Sound curtain, one metre", 11_800),
    p("Phone booth for one", 490_000),
    p("Meeting pod for four", 1_480_000),
    p("Quiet door set", 235_000),
    p("Bass trap, corner", 21_900),
    p("Room survey", 65_000),
    p("Fitting, one day", 78_000),
];

/// Good questions for a first call.
pub fn questions(segment: Segment) -> [&'static str; 3] {
    match segment {
        Segment::Offices => {
            ["Where do people go for a private call today?", "How many people share the open floor?", "Who signs off work on the building?"]
        }
        Segment::Schools => [
            "Which rooms do teachers complain about first?",
            "Can we fit during the holidays, and when are they?",
            "Does the money come from this year's budget?",
        ],
        Segment::Restaurants => [
            "How loud is it on a full Friday evening?",
            "Is the ceiling free, or are there pipes and lights?",
            "Which day are you closed, so we can fit?",
        ],
        Segment::Studios => [
            "What do you record, and at which hours?",
            "Is the problem inside the room, or from next door?",
            "Do you need measured numbers for a client?",
        ],
        Segment::Hotels => [
            "Which rooms do guests write about in reviews?",
            "Is it the doors, the walls or the lobby?",
            "How many rooms can you close at one time?",
        ],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn product_names_are_different() {
        let mut names: Vec<_> = PRODUCTS.iter().map(|p| p.name).collect();
        names.sort_unstable();
        names.dedup();
        assert_eq!(names.len(), PRODUCTS.len());
    }
}
