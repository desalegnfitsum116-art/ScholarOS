/// Shared helpers for the small, JSON-encoded tag lists stored on notes and
/// resources. Tags live in a single TEXT column so the schema stays additive
/// and existing records remain untouched.
pub fn parse_tags(raw: Option<String>) -> Vec<String> {
    raw.and_then(|value| serde_json::from_str::<Vec<String>>(&value).ok())
        .unwrap_or_default()
}

/// Trim, drop blanks, remove case-insensitive duplicates, and cap the list so a
/// single record can never produce an unreasonable amount of metadata.
pub fn sanitize_tags(tags: Vec<String>) -> Vec<String> {
    let mut seen = std::collections::HashSet::new();
    let mut out = Vec::new();
    for tag in tags {
        let trimmed = tag.trim();
        if trimmed.is_empty() {
            continue;
        }
        let capped: String = trimmed.chars().take(40).collect();
        let key = capped.to_lowercase();
        if seen.insert(key) {
            out.push(capped);
        }
        if out.len() >= 20 {
            break;
        }
    }
    out
}

pub fn tags_to_json(tags: &[String]) -> String {
    serde_json::to_string(tags).unwrap_or_else(|_| "[]".to_string())
}
