//! Shared WASM runner for all Bevy examples (Runtime A — Core).
//! Reads ?example=shapes from URL and dispatches to the matching example.

use bevy::prelude::*;
use bevy::window::PrimaryWindow;

// Include auto-generated examples module from build.rs
mod examples {
    include!(concat!(env!("OUT_DIR"), "/examples/mod.rs"));
}

fn get_example_name() -> String {
    let search = web_sys::window()
        .and_then(|w| w.location().search().ok())
        .and_then(|s| s.strip_prefix('?').map(str::to_string))
        .unwrap_or_default();
    search
        .split('&')
        .find_map(|p| {
            p.split_once('=')
                .and_then(|(k, v)| (k == "example").then_some(v.to_string()))
        })
        .unwrap_or_else(|| "shapes".to_string())
}

fn main() {
    let example_name = get_example_name();

    let mut app = App::new();
    examples::dispatch(&example_name, &mut app);

    // Every example registers its own DefaultPlugins (including WindowPlugin),
    // which spawns PrimaryWindow synchronously before WinitPlugin's runner
    // creates the browser canvas inside `app.run()`. Bind it to `#bevy-canvas`.
    let mut primary_window = app
        .world_mut()
        .query_filtered::<&mut Window, With<PrimaryWindow>>();
    for mut window in primary_window.iter_mut(app.world_mut()) {
        window.canvas = Some("#bevy-canvas".into());
        window.fit_canvas_to_parent = true;
    }

    app.run();
}
