use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct TestResult {
    pub id: String,
    pub subject_id: String,
    pub name: String,
    pub test_date: Option<String>,
    pub score: Option<f64>,
    pub max_score: Option<f64>,
    pub percentage: Option<f64>,
    pub grade: Option<String>,
    pub assessment_type: Option<String>,
    pub teacher_comments: Option<String>,
    pub personal_reflection: Option<String>,
    pub grading_scale: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TestResultInput {
    pub id: Option<String>,
    pub subject_id: String,
    pub name: String,
    pub test_date: Option<String>,
    pub score: Option<f64>,
    pub max_score: Option<f64>,
    pub grade: Option<String>,
    pub assessment_type: Option<String>,
    pub teacher_comments: Option<String>,
    pub personal_reflection: Option<String>,
    pub grading_scale: Option<String>,
}
