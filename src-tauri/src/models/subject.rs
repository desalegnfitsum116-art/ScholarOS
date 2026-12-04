use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Subject {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub color: String,
    pub description: Option<String>,
    pub teacher: Option<String>,
    pub academic_level: Option<String>,
    pub start_date: Option<String>,
    pub status: String,
    pub custom_tags: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateSubjectInput {
    pub name: String,
    pub icon: Option<String>,
    pub color: Option<String>,
    pub description: Option<String>,
    pub teacher: Option<String>,
    pub academic_level: Option<String>,
    pub start_date: Option<String>,
    pub custom_tags: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSubjectInput {
    pub id: String,
    pub name: String,
    pub icon: Option<String>,
    pub color: Option<String>,
    pub description: Option<String>,
    pub teacher: Option<String>,
    pub academic_level: Option<String>,
    pub start_date: Option<String>,
    pub status: Option<String>,
    pub custom_tags: Option<String>,
}
