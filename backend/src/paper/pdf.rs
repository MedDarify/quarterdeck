//! Draws a paper as a PDF. It uses the letters that every PDF reader has, so the file stays small.
use super::{Block, Paper};
use pdf_writer::{Content, Name, Pdf, Rect, Ref, Str, TextStr};

const WIDE: f32 = 595.0;
const HIGH: f32 = 842.0;
const SIDE: f32 = 52.0;
const INNER: f32 = WIDE - 2.0 * SIDE;
const BOTTOM: f32 = 64.0;

type Color = [f32; 3];
const INK: Color = [0.071, 0.082, 0.075];
const SOFT: Color = [0.373, 0.4, 0.38];
const LINE: Color = [0.87, 0.885, 0.87];
const GREEN: Color = [0.0, 0.647, 0.384];
const PALE: Color = [0.925, 0.935, 0.92];

/// How wide the letters from space to "~" are, for a size of 1000. From the font files of Adobe.
#[rustfmt::skip]
const PLAIN: [u16; 95] = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
#[rustfmt::skip]
const BOLD: [u16; 95] = [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
    975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
    333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

#[derive(Clone, Copy)]
struct Type {
    size: f32,
    bold: bool,
    color: Color,
}
const BODY: Type = Type { size: 9.5, bold: false, color: INK };
const STRONG: Type = Type { bold: true, ..BODY };
const SMALL: Type = Type { size: 8.5, bold: false, color: SOFT };
const TITLE: Type = Type { size: 24.0, bold: true, color: INK };
const HEADING: Type = Type { size: 11.5, bold: true, color: INK };

impl Type {
    fn width(self, text: &str) -> f32 {
        let letters = if self.bold { &BOLD } else { &PLAIN };
        let sum: u32 =
            text.chars().map(|c| u32::from((c as usize).checked_sub(32).and_then(|i| letters.get(i)).copied().unwrap_or(556))).sum();
        sum as f32 * self.size / 1000.0
    }

    /// Breaks a text into lines that fit.
    fn wrap(self, text: &str, room: f32) -> Vec<String> {
        let mut lines = vec![String::new()];
        for word in text.split_whitespace() {
            let line = lines.last_mut().expect("there is always a line");
            let longer = if line.is_empty() { word.to_string() } else { format!("{line} {word}") };
            if line.is_empty() || self.width(&longer) <= room { *line = longer } else { lines.push(word.into()) }
        }
        lines
    }

    /// Cuts a text that is too long for its place.
    fn cut(self, text: &str, room: f32) -> String {
        if self.width(text) <= room {
            return text.into();
        }
        let mut short: String = text.into();
        while !short.is_empty() && self.width(&short) + self.width("...") > room {
            short.pop();
        }
        format!("{}...", short.trim_end())
    }
}

/// The bytes of a text in the letters of western Europe. Others become a question mark.
fn bytes(text: &str) -> Vec<u8> {
    text.chars().map(|c| if matches!(c as u32, 32..=126 | 160..=255) { c as u8 } else { b'?' }).collect()
}

/// Writes from the top to the bottom, and starts a new page when one is full.
struct Pen {
    pages: Vec<Content>,
    /// The distance from the top.
    y: f32,
}

impl Pen {
    fn page(&mut self) -> &mut Content {
        self.pages.last_mut().expect("there is always a page")
    }

    fn need(&mut self, high: f32) {
        if self.y + high > HIGH - BOTTOM {
            self.pages.push(Content::new());
            self.y = 56.0;
        }
    }

    fn write(&mut self, x: f32, y: f32, text: &str, t: Type) {
        let page = self.page();
        let [r, g, b] = t.color;
        page.set_fill_rgb(r, g, b);
        page.begin_text();
        page.set_font(Name(if t.bold { b"B" } else { b"P" }), t.size);
        page.next_line(x, HIGH - y);
        page.show(Str(&bytes(text)));
        page.end_text();
    }

    fn write_right(&mut self, right: f32, y: f32, text: &str, t: Type) {
        self.write(right - t.width(text), y, text, t);
    }

    fn fill(&mut self, x: f32, y: f32, w: f32, h: f32, [r, g, b]: Color) {
        let page = self.page();
        page.set_fill_rgb(r, g, b);
        page.rect(x, HIGH - y - h, w, h);
        page.fill_nonzero();
    }

    fn rule(&mut self, y: f32) {
        self.fill(SIDE, y, INNER, 0.7, LINE);
    }

    fn heading(&mut self, title: &str) {
        self.need(64.0);
        self.y += 26.0;
        self.write(SIDE, self.y, title, HEADING);
        self.y += 8.0;
    }

    fn row(&mut self, cells: &[String], columns: &[(f32, f32, bool)], t: Type) {
        for (text, &(x, wide, right)) in cells.iter().zip(columns) {
            let text = t.cut(text, wide);
            if right { self.write_right(x + wide, self.y + 12.5, &text, t) } else { self.write(x, self.y + 12.5, &text, t) }
        }
        self.y += 18.0;
    }

    fn block(&mut self, block: &Block) {
        match block {
            Block::Table { title, heads, rows, sums } => {
                self.heading(title);
                let widest = |n: usize| {
                    let cells = rows.iter().chain(sums).filter_map(|r| r.get(n)).map(|c| STRONG.width(c));
                    cells.chain([SMALL.width(&heads[n].text)]).fold(0.0, f32::max) + 1.0
                };
                // The first column takes what the others leave.
                let gap = 14.0;
                let others: Vec<f32> = (1..heads.len()).map(widest).collect();
                let first = INNER - others.iter().map(|w| w + gap).sum::<f32>();
                let mut x = SIDE;
                let columns: Vec<_> = std::iter::once(first)
                    .chain(others)
                    .zip(heads)
                    .map(|(wide, h)| {
                        let at = x;
                        x += wide + gap;
                        (at, wide, h.right)
                    })
                    .collect();
                let names: Vec<String> = heads.iter().map(|h| h.text.clone()).collect();
                self.row(&names, &columns, SMALL);
                self.rule(self.y);
                for (rows, t) in [(rows, BODY), (sums, STRONG)] {
                    for cells in rows {
                        self.need(18.0);
                        self.row(cells, &columns, t);
                        self.rule(self.y);
                    }
                }
            }
            Block::Bars { title, bars } => {
                self.heading(title);
                for bar in bars {
                    self.need(18.0);
                    let (left, room) = (SIDE + 130.0, INNER - 130.0 - 130.0);
                    self.write(SIDE, self.y + 12.5, &BODY.cut(&bar.label, 122.0), BODY);
                    self.fill(left, self.y + 5.0, room, 9.0, PALE);
                    self.fill(left, self.y + 5.0, room * bar.length.clamp(0, 1000) as f32 / 1000.0, 9.0, GREEN);
                    self.write_right(SIDE + INNER, self.y + 12.5, &bar.text, BODY);
                    self.y += 18.0;
                }
            }
            Block::Words { title, lines } => {
                self.heading(title);
                if lines.is_empty() {
                    // Room to write by hand.
                    for _ in 0..8 {
                        self.need(24.0);
                        self.y += 24.0;
                        self.rule(self.y);
                    }
                }
                for text in lines {
                    for line in BODY.wrap(text, INNER) {
                        self.need(14.0);
                        self.write(SIDE, self.y + 11.0, &line, BODY);
                        self.y += 14.0;
                    }
                    self.y += 3.0;
                }
            }
            Block::Sign { names } => {
                self.need(76.0);
                self.y += 56.0;
                let wide = (INNER - 28.0) / 2.0;
                for (n, name) in names.iter().take(2).enumerate() {
                    let x = SIDE + n as f32 * (wide + 28.0);
                    self.fill(x, self.y, wide, 0.8, INK);
                    self.write(x, self.y + 13.0, name, SMALL);
                }
                self.y += 18.0;
            }
        }
    }
}

pub fn draw(paper: &Paper) -> Vec<u8> {
    let mut pen = Pen { pages: vec![Content::new()], y: 60.0 };
    pen.write(SIDE, pen.y, &paper.company, STRONG);
    pen.y += 46.0;
    for line in TITLE.wrap(&paper.title, INNER) {
        pen.write(SIDE, pen.y, &line, TITLE);
        pen.y += 28.0;
    }
    pen.y -= 6.0;
    for line in BODY.wrap(&paper.intro, INNER * 0.82) {
        pen.write(SIDE, pen.y, &line, BODY);
        pen.y += 14.0;
    }
    if !paper.facts.is_empty() {
        pen.y += 8.0;
        let wide = INNER / paper.facts.len() as f32;
        pen.rule(pen.y);
        for (n, f) in paper.facts.iter().enumerate() {
            let x = SIDE + n as f32 * wide;
            pen.write(x, pen.y + 18.0, &f.label, SMALL);
            let value = Type { size: 13.0, bold: true, color: INK };
            pen.write(x, pen.y + 35.0, &value.cut(&f.value, wide - 10.0), value);
        }
        pen.y += 46.0;
        pen.rule(pen.y);
    }
    for block in &paper.blocks {
        pen.block(block);
    }

    let mut next = 0;
    let mut id = || {
        next += 1;
        Ref::new(next)
    };
    let (catalog, tree, plain, bold, info) = (id(), id(), id(), id(), id());
    let pages: Vec<(Ref, Ref)> = pen.pages.iter().map(|_| (id(), id())).collect();
    let mut pdf = Pdf::new();
    pdf.catalog(catalog).pages(tree);
    pdf.document_info(info).title(TextStr(&paper.title)).author(TextStr(&paper.company));
    pdf.pages(tree).kids(pages.iter().map(|p| p.0)).count(pages.len() as i32);
    for (font, name) in [(plain, &b"Helvetica"[..]), (bold, b"Helvetica-Bold")] {
        pdf.type1_font(font).base_font(Name(name)).encoding_predefined(Name(b"WinAnsiEncoding"));
    }
    let count = pages.len();
    for (n, (page, content)) in pages.into_iter().enumerate() {
        let mut p = pdf.page(page);
        p.parent(tree).media_box(Rect::new(0.0, 0.0, WIDE, HIGH)).contents(content);
        p.resources().fonts().pair(Name(b"P"), plain).pair(Name(b"B"), bold);
        drop(p);
        let mut foot = Pen { pages: vec![std::mem::replace(&mut pen.pages[n], Content::new())], y: 0.0 };
        foot.write(SIDE, HIGH - 36.0, &paper.foot, SMALL);
        foot.write_right(SIDE + INNER, HIGH - 36.0, &format!("Page {} of {count}", n + 1), SMALL);
        pdf.stream(content, &foot.pages.remove(0).finish());
    }
    pdf.finish()
}
