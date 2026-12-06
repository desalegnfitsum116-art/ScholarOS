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
    pub group_id: Option<String>,
    pub is_favorite: bool,
    pub sort_order: i64,
    pub last_opened_at: Option<String>,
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
    pub group_id: Option<String>,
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

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SubjectGroup {
    pub id: String,
    pub name: String,
    pub color: Option<String>,
    pub position: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateSubjectGroupInput {
    pub name: String,
    pub color: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSubjectGroupInput {
    pub id: String,
    pub name: String,
    pub color: Option<String>,
}
