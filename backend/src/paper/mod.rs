//! A sheet of A4. The server puts it together one time; the screen and the PDF both draw it from the same parts.
use serde::Serialize;
use ts_rs::TS;

mod pdf;

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Fact {
    pub label: String,
    pub value: String,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Head {
    pub text: String,
    /// Numbers stand on the right.
    pub right: bool,
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Bar {
    pub label: String,
    pub text: String,
    /// How long the bar is, from 0 to 1000.
    pub length: i64,
}

#[derive(Serialize, TS)]
#[serde(tag = "kind", rename_all = "lowercase")]
#[ts(export, export_to = "types.ts")]
pub enum Block {
    Table {
        title: String,
        heads: Vec<Head>,
        rows: Vec<Vec<String>>,
        /// The last rows, in bold.
        sums: Vec<Vec<String>>,
    },
    Bars {
        title: String,
        bars: Vec<Bar>,
    },
    Words {
        title: String,
        lines: Vec<String>,
    },
    /// Lines to sign on.
    Sign {
        names: Vec<String>,
    },
}

#[derive(Serialize, TS)]
#[ts(export, export_to = "types.ts")]
pub struct Paper {
    /// The name of the file, without ".pdf".
    pub file: String,
    pub company: String,
    pub title: String,
    pub intro: String,
    pub facts: Vec<Fact>,
    pub blocks: Vec<Block>,
    pub foot: String,
}

pub fn fact(label: &str, value: impl Into<String>) -> Fact {
    Fact { label: label.into(), value: value.into() }
}

/// The names of the columns. A ">" in front puts a column on the right.
pub fn heads(names: &[&str]) -> Vec<Head> {
    names.iter().map(|n| Head { text: n.trim_start_matches('>').into(), right: n.starts_with('>') }).collect()
}

impl Paper {
    pub fn pdf(&self) -> Vec<u8> {
        pdf::draw(self)
    }
}

/// "Riverside School" becomes "riverside-school".
pub fn file_name(text: &str) -> String {
    let plain: String = text.to_lowercase().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '-' }).collect();
    plain.split('-').filter(|p| !p.is_empty()).collect::<Vec<_>>().join("-")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_of_files() {
        assert_eq!(file_name("Proposal, Café & Söhne 12%"), "proposal-caf-s-hne-12");
    }

    #[test]
    fn a_long_paper_goes_on_with_a_second_page() {
        let row = |n: usize| vec![format!("Deal {n} \\ (with é)"), "$1,000".into()];
        let paper = |rows| Paper {
            file: "a".into(),
            company: "Hushwood".into(),
            title: "Report".into(),
            intro: "word ".repeat(60),
            facts: vec![fact("Booked", "$1"), fact("Quota", "$2")],
            blocks: vec![
                Block::Table {
                    title: "Deals".into(),
                    heads: heads(&["Deal", ">Value"]),
                    rows: (0..rows).map(row).collect(),
                    sums: vec![vec!["All".into(), "$9".into()]],
                },
                Block::Bars { title: "People".into(), bars: vec![Bar { label: "A".into(), text: "50%".into(), length: 500 }] },
                Block::Words { title: "Note".into(), lines: vec!["Hello".into()] },
                Block::Sign { names: vec!["You".into(), "Us".into()] },
            ],
            foot: "Made today".into(),
        };
        let count = |pdf: Vec<u8>| String::from_utf8_lossy(&pdf).matches("/Type /Page\n").count();
        assert!(paper(3).pdf().starts_with(b"%PDF-1."));
        assert_eq!((count(paper(3).pdf()), count(paper(40).pdf())), (1, 2));
    }
}
