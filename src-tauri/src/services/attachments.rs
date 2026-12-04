use std::{fs, path::PathBuf};
use uuid::Uuid;
use crate::error::AppError;

pub fn ensure_dir(dir: &PathBuf) -> Result<(), AppError> {
    fs::create_dir_all(dir)?;
    Ok(())
}

pub fn unique_stored_name(original_name: &str) -> String {
    let ext = std::path::Path::new(original_name)
        .extension()
        .and_then(|e| e.to_str())
        .filter(|e| !e.is_empty());
    match ext {
        Some(ext) => format!("{}.{}", Uuid::new_v4(), ext),
        None => Uuid::new_v4().to_string(),
    }
}
