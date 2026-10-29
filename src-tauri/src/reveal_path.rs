use std::path::{Path, PathBuf};
use std::process::Command;

fn checked(path: &str) -> Result<PathBuf, String> {
    let candidate = Path::new(path);
    if path.is_empty() || !candidate.is_absolute() {
        return Err("path must be absolute".into());
    }
    let resolved = candidate.canonicalize().map_err(|_| "path does not exist".to_string())?;
    if !resolved.exists() {
        return Err("path does not exist".into());
    }
    Ok(resolved)
}

#[cfg(target_os = "macos")]
fn launch(target: &Path) -> std::io::Result<std::process::Child> {
    Command::new("open").arg("-R").arg(target).spawn()
}

#[cfg(target_os = "windows")]
fn launch(target: &Path) -> std::io::Result<std::process::Child> {
    use std::os::windows::process::CommandExt;
    let shown = target.to_string_lossy();
    let plain = match shown.strip_prefix(r"\\?\UNC\") {
        Some(rest) => format!(r"\\{rest}"),
        None => shown.strip_prefix(r"\\?\").unwrap_or(&shown).to_string(),
    };
    let mut argument = std::ffi::OsString::from("/select,\"");
    argument.push(&plain);
    argument.push("\"");
    Command::new("explorer").raw_arg(argument).spawn()
}

#[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
fn launch(target: &Path) -> std::io::Result<std::process::Child> {
    let folder = if target.is_dir() { target } else { target.parent().unwrap_or(target) };
    Command::new("xdg-open").arg(folder).spawn()
}

#[tauri::command(async)]
pub fn reveal_path(path: String) -> Result<(), String> {
    let target = checked(&path)?;
    let mut child = launch(&target).map_err(|e| e.to_string())?;
    let _ = child.wait();
    Ok(())
}
