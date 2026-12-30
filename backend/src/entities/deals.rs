//! A sale, from the first talk until it is won or lost.
use crate::core::kinds::{Segment, Source, Stage};
use sea_orm::entity::prelude::*;

#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "deals")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub number: i32,
    #[sea_orm(column_type = "Text")]
    pub name: String,
    #[sea_orm(column_type = "Text")]
    pub contact: String,
    #[sea_orm(column_type = "Text")]
    pub contact_role: String,
    #[sea_orm(column_type = "Text")]
    pub email: String,
    #[sea_orm(column_type = "Text")]
    pub city: String,
    pub segment: Segment,
    pub source: Source,
    pub owner_id: Uuid,
    pub stage: Stage,
    pub cents: i64,
    pub discount_bp: i32,
    pub closes_on: Date,
    pub closed_at: Option<DateTimeUtc>,
    #[sea_orm(column_type = "Text")]
    pub lost_why: Option<String>,
    #[sea_orm(column_type = "Text")]
    pub next_step: String,
    pub next_on: Option<Date>,
    pub made_at: DateTimeUtc,
    pub touched_at: DateTimeUtc,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
