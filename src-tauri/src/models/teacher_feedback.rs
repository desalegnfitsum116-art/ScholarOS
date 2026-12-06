use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct TeacherFeedback {
    pub id: String,
    pub subject_id: String,
    pub teacher_name: Option<String>,
    pub date_received: Option<String>,
    pub title: String,
    pub content: String,
    pub related_assignment_id: Option<String>,
    pub related_test_id: Option<String>,
    pub improvement_suggestions: Option<String>,
    pub personal_response: Option<String>,
    pub reviewed: bool,
    pub category: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TeacherFeedbackInput {
    pub id: Option<String>,
    pub subject_id: String,
    pub teacher_name: Option<String>,
    pub date_received: Option<String>,
    pub title: String,
    pub content: Option<String>,
    pub related_assignment_id: Option<String>,
    pub related_test_id: Option<String>,
    pub improvement_suggestions: Option<String>,
    pub personal_response: Option<String>,
    pub reviewed: Option<bool>,
    pub category: Option<String>,
}
