//! Somebody who may become a customer.
use crate::core::kinds::{LeadStatus, Segment, Source};
use sea_orm::entity::prelude::*;

#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "leads")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    #[sea_orm(column_type = "Text")]
    pub company: String,
    #[sea_orm(column_type = "Text")]
    pub contact: String,
    #[sea_orm(column_type = "Text")]
    pub contact_role: String,
    #[sea_orm(column_type = "Text")]
    pub email: String,
    #[sea_orm(column_type = "Text")]
    pub phone: String,
    #[sea_orm(column_type = "Text")]
    pub city: String,
    pub segment: Segment,
    pub source: Source,
    pub status: LeadStatus,
    #[sea_orm(column_type = "Text")]
    pub need: String,
    pub rooms: i32,
    pub guess_cents: i64,
    pub owner_id: Option<Uuid>,
    pub deal_id: Option<Uuid>,
    pub made_at: DateTimeUtc,
    pub touched_at: Option<DateTimeUtc>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
