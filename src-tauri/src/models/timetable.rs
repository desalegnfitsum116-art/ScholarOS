use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct TimetableEntry {
    pub id: String, pub subject_id: String, pub class_name: Option<String>, pub teacher: Option<String>,
    pub day_of_week: i64, pub start_time: String, pub end_time: String, pub location: Option<String>,
    pub notes: Option<String>, pub created_at: String, pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimetableEntryInput {
    pub id: Option<String>, pub subject_id: String, pub class_name: Option<String>, pub teacher: Option<String>,
    pub day_of_week: i64, pub start_time: String, pub end_time: String, pub location: Option<String>, pub notes: Option<String>,
}
