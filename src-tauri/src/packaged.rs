use std::path::PathBuf;

use tauri::Manager;

pub const ENGINE: &str = "formpromo-engine";

pub fn engine_program(handle: &tauri::AppHandle) -> Option<PathBuf> {
    if !cfg!(target_os = "macos") {
        return None;
    }
    let program = handle.path().resource_dir().ok()?.join("engine").join(ENGINE);
    program.is_file().then_some(program)
}
