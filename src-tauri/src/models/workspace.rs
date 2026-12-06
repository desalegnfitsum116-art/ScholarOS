use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceLayout {
    pub id: String,
    pub subject_id: String,
    pub layout_name: String,
    pub created_at: String,
    pub updated_at: String,
    pub blocks: Vec<WorkspaceBlock>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceBlock {
    pub id: String,
    pub workspace_layout_id: String,
    pub block_type: String,
    pub block_position: i32,
    pub block_size: String,
    pub is_visible: bool,
    pub is_pinned: bool,
    pub configuration: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceBlockInput {
    pub id: Option<String>,
    pub block_type: String,
    pub block_size: Option<String>,
    pub is_visible: Option<bool>,
    pub is_pinned: Option<bool>,
    pub configuration: Option<String>,
}
