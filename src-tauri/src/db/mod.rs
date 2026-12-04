pub mod connection;
pub mod migrations;

use tauri::AppHandle;
use crate::error::AppError;
use connection::DbState;

pub fn init(app: &AppHandle) -> Result<DbState, AppError> {
    let state = connection::init(app)?;
    {
        let conn = state.conn.lock().map_err(|_| AppError::new("Failed to lock database connection"))?;
        migrations::run(&conn)?;
    }
    Ok(state)
}
