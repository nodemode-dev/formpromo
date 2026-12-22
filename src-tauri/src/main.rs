#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(target_os = "linux")]
mod desktop_entry;
mod engine_start;
mod packaged;
mod reveal;
mod reveal_path;
#[cfg(target_os = "linux")]
mod system_wayland;
mod titlebar;
mod traffic_lights;
mod ui_scale;
mod window_store;

use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use rand::RngCore;
use tauri::{Manager, RunEvent, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;
use tauri_plugin_updater::UpdaterExt;

struct Backend(Mutex<Option<CommandChild>>);

const FALLBACK_LOGICAL: (f64, f64) = (1440.0, 900.0);
const MIN_LOGICAL: (f64, f64) = (1100.0, 700.0);
const SCREEN_FRACTION: f64 = 0.9;
static FAILED: AtomicBool = AtomicBool::new(false);

#[cfg(target_os = "linux")]
const DESKTOP: desktop_entry::Spec = desktop_entry::Spec {
    id: "ai.nodemode.formpromo",
    name: "FormPromo",
    comment: "FormPromo turns a kit of your media, style and sourced claims and one of 76 templates into a promo film, a FormCut or FormVFX project or a FormEncoder delivery.",
    categories: "AudioVideo;Video;Graphics;",
};

#[cfg(target_os = "linux")]
#[tauri::command]
fn desktop_entry_status(app: tauri::AppHandle, state: tauri::State<'_, desktop_entry::DesktopEntry>) -> desktop_entry::Status {
    desktop_entry::status(&app, &state, &DESKTOP)
}

#[cfg(target_os = "linux")]
#[tauri::command]
fn desktop_entry_set(app: tauri::AppHandle, state: tauri::State<'_, desktop_entry::DesktopEntry>, on: bool) -> Result<desktop_entry::Status, String> {
    desktop_entry::set_enabled(&app, &DESKTOP, on)?;
    Ok(desktop_entry::status(&app, &state, &DESKTOP))
}

#[cfg(not(target_os = "linux"))]
#[tauri::command]
fn desktop_entry_status() -> serde_json::Value {
    serde_json::json!({ "outcome": "none", "appimage": false, "enabled": false, "path": "" })
}

#[cfg(not(target_os = "linux"))]
#[tauri::command]
fn desktop_entry_set(on: bool) -> serde_json::Value {
    let _ = on;
    desktop_entry_status()
}

fn kill_backend(handle: &tauri::AppHandle) {
    if let Some(child) = handle.state::<Backend>().0.lock().unwrap().take() {
        let _ = child.kill();
    }
}

fn close_splash(handle: &tauri::AppHandle) {
    if let Some(splash) = handle.get_webview_window("splash") {
        let _ = splash.close();
    }
}

fn launch_token() -> String {
    let mut bytes = [0u8; 32];
    rand::rng().fill_bytes(&mut bytes);
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn open_argument() -> Option<String> {
    std::env::args().skip(1).find(|arg| {
        let lower = arg.to_lowercase();
        lower.ends_with(".fptemplate") && std::path::Path::new(arg).exists()
    })
}

fn healthy(port: u16) -> bool {
    let addr: SocketAddr = ([127, 0, 0, 1], port).into();
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(800)) else { return false };
    let _ = stream.set_read_timeout(Some(Duration::from_millis(1500)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(1500)));
    let request = format!("GET /api/health HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n");
    if stream.write_all(request.as_bytes()).is_err() {
        return false;
    }
    let mut body = String::new();
    let _ = stream.read_to_string(&mut body);
    let ok = regex::Regex::new(r#""app"\s*:\s*"formpromo""#).unwrap();
    body.starts_with("HTTP/1.1 200") && ok.is_match(&body)
}

fn wait_healthy(port: u16, deadline: Instant) -> bool {
    while Instant::now() < deadline {
        if healthy(port) {
            return true;
        }
        std::thread::sleep(Duration::from_millis(150));
    }
    false
}

fn open_main(handle: &tauri::AppHandle, url: tauri::Url) {
    let (width, height) = handle
        .primary_monitor()
        .ok()
        .flatten()
        .map(|monitor| {
            let size = monitor.size();
            let scale = monitor.scale_factor();
            ((size.width as f64 / scale) * SCREEN_FRACTION, (size.height as f64 / scale) * SCREEN_FRACTION)
        })
        .unwrap_or(FALLBACK_LOGICAL);
    let origin = url.origin().ascii_serialization();
    let builder = WebviewWindowBuilder::new(handle, "main", WebviewUrl::External(url))
        .title("FormPromo")
        .initialization_script(window_store::script(handle, &origin))
        .visible(reveal::BUILD_VISIBLE)
        .background_color(reveal::BACKGROUND)
        .disable_drag_drop_handler()
        .inner_size(width, height)
        .min_inner_size(MIN_LOGICAL.0, MIN_LOGICAL.1)
        .decorations(titlebar::decorated(handle))
        .initialization_script(titlebar::script(handle))
        .center();
    #[cfg(target_os = "macos")]
    let builder = builder.title_bar_style(tauri::TitleBarStyle::Overlay).hidden_title(true);
    let builder = builder.on_page_load(|window, payload| {
        ui_scale::apply(window.as_ref());
        if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
            traffic_lights::place(&window.as_ref().window());
        }
    });
    if let Ok(window) = builder.build() {
        reveal::conceal(&window);
        traffic_lights::place(&window.as_ref().window());
    } else {
        close_splash(handle);
    }
}

fn check_for_updates(handle: tauri::AppHandle) {
    let configured = handle
        .config()
        .plugins
        .0
        .get("updater")
        .and_then(|updater| updater.get("pubkey"))
        .and_then(|key| key.as_str())
        .map_or(false, |key| !key.is_empty());
    if !configured {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let Ok(updater) = handle.updater() else { return };
        let Ok(Some(update)) = updater.check().await else { return };
        let install = handle
            .dialog()
            .message(format!("formpromo {} is available. Install it and restart?", update.version))
            .title("Update available")
            .buttons(MessageDialogButtons::OkCancel)
            .blocking_show();
        if install && update.download_and_install(|_, _| {}, || {}).await.is_ok() {
            kill_backend(&handle);
            handle.restart();
        }
    });
}

fn fail_start(handle: &tauri::AppHandle, failure: engine_start::Failure, tail: &Mutex<engine_start::Tail>) {
    if FAILED.swap(true, Ordering::SeqCst) {
        return;
    }
    let text = engine_start::message(&failure, &tail.lock().unwrap());
    let handle = handle.clone();
    std::thread::spawn(move || {
        eprintln!("formpromo: {text}");
        if let Some(splash) = handle.get_webview_window("splash") {
            let _ = splash.hide();
        }
        handle
            .dialog()
            .message(text)
            .title(engine_start::APP)
            .kind(MessageDialogKind::Error)
            .buttons(MessageDialogButtons::Ok)
            .blocking_show();
        kill_backend(&handle);
        handle.exit(1);
    });
}

fn main() {
    #[cfg(target_os = "linux")]
    system_wayland::use_system_wayland();
    reveal::mark_launch();
    let builder = tauri::Builder::default();
    #[cfg(target_os = "linux")]
    let builder = builder.manage(desktop_entry::DesktopEntry::default());
    let app = builder
        .on_window_event(|window, event| {
            if window.label() == "main"
                && matches!(
                    event,
                    WindowEvent::Resized(_)
                        | WindowEvent::Focused(_)
                        | WindowEvent::ThemeChanged(_)
                        | WindowEvent::ScaleFactorChanged { .. }
                )
            {
                traffic_lights::place(window);
            }
        })
        .invoke_handler(tauri::generate_handler![traffic_lights::set_window_title, reveal::app_ready, reveal_path::reveal_path, desktop_entry_status, desktop_entry_set, ui_scale::ui_scale_get, ui_scale::ui_scale_set, titlebar::titlebar_get, titlebar::titlebar_set, window_store::window_store_set])
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Backend(Mutex::new(None)))
        .setup(|app| {
            #[cfg(target_os = "linux")]
            desktop_entry::sync(app.handle(), &DESKTOP);
            let handle = app.handle().clone();
            reveal::round_splash(&handle);

            if let Ok(adopted) = std::env::var("FORMPROMO_WINDOW_URL") {
                if let Ok(url) = adopted.parse::<tauri::Url>() {
                    open_main(&handle, url);
                    return Ok(());
                }
            }

            let token = launch_token();
            let tail = Arc::new(Mutex::new(engine_start::Tail::default()));
            let engine = match packaged::engine_program(&handle) {
                Some(program) => Ok(app.shell().command(program)),
                None => app.shell().sidecar(packaged::ENGINE),
            };
            let Ok(engine) = engine else {
                fail_start(&handle, engine_start::Failure::Missing, &tail);
                return Ok(());
            };
            let mut sidecar = engine
                .args(["--announce"])
                .env("FORMPROMO_PORT", "0")
                .env("FORMPROMO_LAUNCH_TOKEN", &token)
                .env("FORMPROMO_PARENT_PID", std::process::id().to_string());
            if let Some(path) = open_argument() {
                sidecar = sidecar.env("FORMPROMO_OPEN", path);
            }
            let (mut rx, child) = match sidecar.spawn() {
                Ok(running) => running,
                Err(err) => {
                    fail_start(&handle, engine_start::Failure::NotStarted(err.to_string()), &tail);
                    return Ok(());
                }
            };
            app.state::<Backend>().0.lock().unwrap().replace(child);

            let started = Arc::new(AtomicBool::new(false));
            let watchdog_flag = started.clone();
            let watchdog_handle = handle.clone();
            let watchdog_tail = tail.clone();
            std::thread::spawn(move || {
                std::thread::sleep(engine_start::START_WAIT);
                if !watchdog_flag.load(Ordering::SeqCst) {
                    fail_start(&watchdog_handle, engine_start::Failure::TimedOut, &watchdog_tail);
                }
            });

            tauri::async_runtime::spawn(async move {
                let pattern = regex::Regex::new(r"FORMPROMO_ENGINE_URL=(http://127\.0\.0\.1:(\d+))").unwrap();
                let mut opened = false;
                while let Some(event) = rx.recv().await {
                    let line = match event {
                        CommandEvent::Stdout(bytes) => String::from_utf8_lossy(&bytes).into_owned(),
                        CommandEvent::Stderr(bytes) => {
                            tail.lock().unwrap().push(&String::from_utf8_lossy(&bytes));
                            continue;
                        }
                        CommandEvent::Terminated(ended) => {
                            if !started.load(Ordering::SeqCst) {
                                fail_start(&handle, engine_start::Failure::Stopped(ended.code), &tail);
                            }
                            break;
                        }
                        _ => continue,
                    };
                    tail.lock().unwrap().push(&line);
                    if opened {
                        continue;
                    }
                    let Some(captures) = pattern.captures(&line) else { continue };
                    let Ok(port) = captures[2].parse::<u16>() else { continue };
                    opened = true;
                    let deadline = Instant::now() + engine_start::START_WAIT;
                    let ready = tauri::async_runtime::spawn_blocking(move || wait_healthy(port, deadline))
                        .await
                        .unwrap_or(false);
                    if !ready {
                        fail_start(&handle, engine_start::Failure::TimedOut, &tail);
                        break;
                    }
                    started.store(true, Ordering::SeqCst);
                    let url: tauri::Url = format!("http://127.0.0.1:{port}/#claim={token}").parse().expect("loopback url");
                    open_main(&handle, url);
                    check_for_updates(handle.clone());
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("tauri app should build");

    app.run(|handle, event| {
        if let RunEvent::Exit = event {
            kill_backend(handle);
        }
    });
}
