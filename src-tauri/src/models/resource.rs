use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Resource {
    pub id: String,
    pub subject_id: String,
    pub title: String,
    pub description: Option<String>,
    pub resource_type: String,
    pub url: Option<String>,
    pub personal_comments: Option<String>,
    pub tags: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResourceInput {
    pub id: Option<String>,
    pub subject_id: String,
    pub title: String,
    pub description: Option<String>,
    pub resource_type: Option<String>,
    pub url: Option<String>,
    pub personal_comments: Option<String>,
    pub tags: Option<Vec<String>>,
}
