use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct RevisionTopic {
    pub id: String,
    pub subject_id: String,
    pub title: String,
    pub description: Option<String>,
    pub completed: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RevisionTopicInput {
    pub id: Option<String>,
    pub subject_id: String,
    pub title: String,
    pub description: Option<String>,
    pub completed: Option<bool>,
}
