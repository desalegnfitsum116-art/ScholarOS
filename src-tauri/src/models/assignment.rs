use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Assignment {
    pub id: String,
    pub subject_id: String,
    pub title: String,
    pub description: Option<String>,
    pub date_assigned: Option<String>,
    pub due_date: Option<String>,
    pub status: String,
    pub priority: String,
    pub notes: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssignmentInput {
    pub id: Option<String>,
    pub subject_id: String,
    pub title: String,
    pub description: Option<String>,
    pub date_assigned: Option<String>,
    pub due_date: Option<String>,
    pub status: Option<String>,
    pub priority: Option<String>,
    pub notes: Option<String>,
}
