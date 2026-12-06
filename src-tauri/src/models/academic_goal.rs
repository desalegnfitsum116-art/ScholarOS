use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AcademicGoal {
    pub id: String,
    pub subject_id: String,
    pub title: String,
    pub description: Option<String>,
    pub target_date: Option<String>,
    pub completed: bool,
    pub progress: Option<f64>,
    pub category: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AcademicGoalInput {
    pub id: Option<String>,
    pub subject_id: String,
    pub title: String,
    pub description: Option<String>,
    pub target_date: Option<String>,
    pub completed: Option<bool>,
    pub progress: Option<f64>,
    pub category: Option<String>,
}
