//! The fixed lists of words. The same words are in the database, in the API and in the front end.
use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

macro_rules! words {
    ($(#[$doc:meta])* $name:ident { $($(#[$inner:meta])* $variant:ident = $word:literal, $label:literal;)+ }) => {
        $(#[$doc])*
        #[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, EnumIter, DeriveActiveEnum, Serialize, Deserialize, TS)]
        #[sea_orm(rs_type = "String", db_type = "Text")]
        #[serde(rename_all = "lowercase")]
        #[ts(export, export_to = "types.ts")]
        pub enum $name { $($(#[$inner])* #[sea_orm(string_value = $word)] $variant,)+ }
        impl $name {
            pub const ALL: &[Self] = &[$(Self::$variant),+];
            /// How a person reads it.
            pub fn label(self) -> &'static str {
                match self { $(Self::$variant => $label,)+ }
            }
        }
    };
}

words! {
    /// A manager sees and changes everything. A rep changes only their own deals and leads.
    Role { Manager = "manager", "Manager"; Rep = "rep", "Sales rep"; }
}
words! {
    Segment {
        Offices = "offices", "Offices";
        Schools = "schools", "Schools";
        Restaurants = "restaurants", "Restaurants";
        Studios = "studios", "Studios";
        Hotels = "hotels", "Hotels";
    }
}
words! {
    Source {
        Website = "website", "Website";
        Architect = "architect", "An architect";
        Fair = "fair", "Trade fair";
        Referral = "referral", "A customer told them";
        Cold = "cold", "We called first";
    }
}
words! {
    LeadStatus {
        New = "new", "New";
        Tried = "tried", "Tried";
        Talking = "talking", "Talking";
        Deal = "deal", "Became a deal";
        Dropped = "dropped", "Dropped";
    }
}
words! {
    DoingKind {
        Call = "call", "Call";
        Meeting = "meeting", "Meeting";
        Email = "email", "Email";
        Note = "note", "Note";
        Move = "move", "Moved";
        Won = "won", "Won";
        Lost = "lost", "Lost";
    }
}
words! {
    /// Where a deal is. The first four are open.
    Stage {
        Talk = "talk", "First talk";
        Survey = "survey", "Room survey";
        Proposal = "proposal", "Proposal";
        Terms = "terms", "Terms";
        Won = "won", "Won";
        Lost = "lost", "Lost";
    }
}

impl Stage {
    pub const OPEN: [Self; 4] = [Self::Talk, Self::Survey, Self::Proposal, Self::Terms];

    pub fn open(self) -> bool {
        !matches!(self, Self::Won | Self::Lost)
    }

    /// How many of a hundred deals at this stage are won in the end.
    pub fn chance(self) -> i64 {
        match self {
            Self::Talk => 10,
            Self::Survey => 30,
            Self::Proposal => 50,
            Self::Terms => 80,
            Self::Won => 100,
            Self::Lost => 0,
        }
    }

    /// The part of the value that the forecast counts on.
    pub fn weighted(self, cents: i64) -> i64 {
        (cents * self.chance() + 50) / 100
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_forecast_counts_a_part_of_an_open_deal() {
        assert_eq!(Stage::Terms.weighted(10_001), 8_001);
        assert_eq!(Stage::Won.weighted(10_001), 10_001);
        assert_eq!(Stage::Lost.weighted(10_001), 0);
        assert!(Stage::OPEN.iter().all(|s| s.open()) && !Stage::Won.open());
    }

    #[test]
    fn chances_grow_with_the_stage() {
        assert!(Stage::OPEN.windows(2).all(|w| w[0].chance() < w[1].chance()));
    }
}
