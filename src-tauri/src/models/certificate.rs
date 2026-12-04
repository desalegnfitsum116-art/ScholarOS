use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Certificate {
    pub id: String,
    pub subject_id: Option<String>,
    pub title: String,
    pub issuing_organization: Option<String>,
    pub date_received: Option<String>,
    pub description: Option<String>,
    pub achievement_category: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CertificateInput {
    pub id: Option<String>,
    pub subject_id: Option<String>,
    pub title: String,
    pub issuing_organization: Option<String>,
    pub date_received: Option<String>,
    pub description: Option<String>,
    pub achievement_category: Option<String>,
}
