use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DashboardLayout {
    pub id: String,
    pub layout_name: String,
    pub created_at: String,
    pub updated_at: String,
    pub widgets: Vec<DashboardWidget>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DashboardWidget {
    pub id: String,
    pub dashboard_layout_id: String,
    pub widget_type: String,
    pub widget_position: i32,
    pub widget_size: String,
    pub is_visible: bool,
    pub is_pinned: bool,
    pub configuration: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardWidgetInput {
    pub id: Option<String>,
    pub widget_type: String,
    pub widget_size: Option<String>,
    pub is_visible: Option<bool>,
    pub is_pinned: Option<bool>,
    pub configuration: Option<String>,
}
