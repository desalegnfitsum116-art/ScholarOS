use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CalendarEvent {
    pub id: String, pub subject_id: Option<String>, pub title: String, pub description: Option<String>,
    pub event_type: String, pub start_at: String, pub end_at: Option<String>, pub all_day: bool,
    pub source_type: Option<String>, pub source_id: Option<String>, pub created_at: String, pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarEventInput {
    pub id: Option<String>, pub subject_id: Option<String>, pub title: String, pub description: Option<String>,
    pub event_type: Option<String>, pub start_at: String, pub end_at: Option<String>, pub all_day: Option<bool>,
    pub source_type: Option<String>, pub source_id: Option<String>,
}
