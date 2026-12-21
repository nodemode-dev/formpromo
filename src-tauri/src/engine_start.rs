use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::time::Duration;

pub const APP: &str = "FormPromo";
pub const START_WAIT: Duration = Duration::from_secs(90);
const DATA_ENV: &str = "FORMPROMO_DATA_DIR";
const TOKEN_MARK: &str = "claim=";
const TAIL_LINES: usize = 12;
const LINE_CHARS: usize = 300;

pub enum Failure {
    Missing,
    NotStarted(String),
    Stopped(Option<i32>),
    TimedOut,
}

#[derive(Default)]
pub struct Tail(VecDeque<String>);

impl Tail {
    pub fn push(&mut self, line: &str) {
        let clean: String = line.chars().filter(|c| !c.is_control()).take(LINE_CHARS).collect();
        if clean.trim().is_empty() || line.contains(TOKEN_MARK) {
            return;
        }
        if self.0.len() == TAIL_LINES {
            self.0.pop_front();
        }
        self.0.push_back(clean);
    }
}

fn sentence(failure: &Failure) -> String {
    match failure {
        Failure::Missing => format!("{APP} could not start: its engine program is missing from the install. Installing {APP} again puts it back."),
        Failure::NotStarted(reason) => format!("{APP} could not start its engine: {reason}"),
        Failure::Stopped(Some(code)) => format!("{APP} could not start: its engine stopped with code {code} before the window could open."),
        Failure::Stopped(None) => format!("{APP} could not start: its engine stopped before the window could open."),
        Failure::TimedOut => format!("{APP} could not start: it waited {} seconds for its engine to answer and that did not happen.", START_WAIT.as_secs()),
    }
}

pub fn message(failure: &Failure, tail: &Tail) -> String {
    let mut text = sentence(failure);
    if !tail.0.is_empty() {
        text.push_str("\n\nThe engine's last lines:\n");
        text.push_str(&tail.0.iter().cloned().collect::<Vec<_>>().join("\n"));
    } else if matches!(failure, Failure::Stopped(_) | Failure::TimedOut) {
        text.push_str("\n\nThe engine wrote nothing before that.");
    }
    if let Some(path) = log_path() {
        text.push_str("\n\nThe engine's log: ");
        text.push_str(&path.to_string_lossy());
    }
    text
}

fn log_path() -> Option<PathBuf> {
    let var = |name: &str| std::env::var(name).ok().filter(|value| !value.trim().is_empty());
    #[allow(deprecated)]
    let home = std::env::home_dir();
    let folder = match var(DATA_ENV) {
        Some(named) => match (named.strip_prefix("~/"), &home) {
            (Some(rest), Some(home)) => home.join(rest),
            _ => PathBuf::from(named),
        },
        None => default_folder(home.as_deref()?, &var),
    };
    Some(folder.join("logs").join("formpromo-engine.log"))
}

#[cfg(target_os = "macos")]
fn default_folder(home: &Path, _var: &dyn Fn(&str) -> Option<String>) -> PathBuf {
    home.join("Library").join("Application Support").join(APP)
}

#[cfg(windows)]
fn default_folder(home: &Path, var: &dyn Fn(&str) -> Option<String>) -> PathBuf {
    var("APPDATA").map(PathBuf::from).unwrap_or_else(|| home.join("AppData").join("Roaming")).join(APP)
}

#[cfg(not(any(target_os = "macos", windows)))]
fn default_folder(home: &Path, var: &dyn Fn(&str) -> Option<String>) -> PathBuf {
    var("XDG_DATA_HOME").map(PathBuf::from).unwrap_or_else(|| home.join(".local").join("share")).join("formpromo")
}
