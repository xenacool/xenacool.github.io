// build.rs — Auto-generates example wrapper modules at compile time.
// Replaces gen_examples.py. Runs automatically on `cargo build`.

use std::path::{Path, PathBuf};
use std::fs;

fn main() {
    let out_dir = std::env::var("OUT_DIR").unwrap();
    let examples_dir = Path::new(&out_dir).join("examples");
    fs::create_dir_all(&examples_dir).unwrap();

    // Project root is ../../ from wasm_runner/
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .parent()
        .unwrap();
    let libs = root.join("libs");

    let gradmesh: &[&str] = &[
        "animated_curves_3d", "appearance", "arbitrary_shapes", "architecture",
        "character_creator", "composed_shapes", "curves", "deformation", "gradient_2d",
        "hello_sphere", "immediate", "instanced", "instanced_2d", "instanced_2d_dynamic",
        "instanced_mesh_swap", "lerp", "lerp_2d",
        "lod_and_culling", "mix_spaces", "path_booleans", "path_stroke_offset", "pbr_effects",
        "polyline", "ramps_and_relief", "retained", "road", "sdf_2d", "sdf_2d_patterns",
        "sdf_csg", "sdf_dash_gallery", "sdf_lerp", "shapes", "spline_relax_and_twist",
        "standalone", "style_lerp", "styles", "sweep", "terrain",
    ];

    let dragging: &[&str] = &[
        "blend_square", "carousel", "chain_of_cells", "clock", "constellation",
        "cookie_cutter_3d", "curve_handles_demo", "dag", "equal_constraint", "gears",
        "gizmo_3d", "graspable_math", "gradient_hanoi_3d", "gradient_kanban_2d",
        "gradmesh_showcase", "heightmap_brush", "hud_and_radial", "instanced_grove",
        "lists_in_lists", "memoized_mosaic", "morph_and_presence", "operators_advanced", "orbiting_planet", "path_boolean_studio",
        "reorder_list", "ring_of_beads", "scene_3d", "scheduler", "slider", "stickiness",
        "stroke_and_offset_lab", "surface_globe", "tactile_tessellations",
        "tactile_tessellations_3d", "tessellations", "three_way", "toggle",
        "widgets_and_selection",
    ];

    let mut mod_lines = vec![
        "// Auto-generated at compile time by build.rs.\n".to_string(),
        "use bevy::prelude::*;\n".to_string(),
        "".to_string(),
    ];

    let mut dispatch_matches = Vec::new();
    let mut examples: Vec<(&str, &str, String, String)> = Vec::new();

    for (lib, prefix, names) in [
        ("bevy_gradmesh", "gm", gradmesh),
        ("bevy_composable_dragging", "cd", dragging),
    ] {
        for name in names {
            let (entry_path, is_dir) = resolve_example_entry(&libs, lib, name);
            let wrapper = generate_wrapper(lib, name, &entry_path);
            let mod_name = format!("{}_{}", prefix, name);
            write_example_module(&examples_dir, &mod_name, &entry_path, is_dir, &wrapper);
            mod_lines.push(format!("pub mod {};\n", mod_name));
            dispatch_matches.push(format!("        \"{}\" => {}::run(app),", name, mod_name));

            let source_url = if is_dir {
                format!("https://github.com/xenacool/{}/tree/main/examples/{}", lib, name)
            } else {
                format!("https://github.com/xenacool/{}/tree/main/examples/{}.rs", lib, name)
            };
            examples.push((name, lib, format_title(name), source_url));
        }
    }

    // Dispatch function
    mod_lines.push("/// Dispatch to the named example\n".to_string());
    mod_lines.push("pub fn dispatch(name: &str, app: &mut App) {\n".to_string());
    mod_lines.push("    match name {\n".to_string());
    for m in &dispatch_matches {
        mod_lines.push(format!("{}\n", m));
    }
    mod_lines.push("        _ => {\n".to_string());
    mod_lines.push("            bevy::log::warn!(\"Unknown example: {}. Showing shapes.\", name);\n".to_string());
    mod_lines.push("            gm_shapes::run(app);\n".to_string());
    mod_lines.push("        }\n".to_string());
    mod_lines.push("    }\n".to_string());
    mod_lines.push("}\n".to_string());

    fs::write(examples_dir.join("mod.rs"), mod_lines.join("")).unwrap();

    // Generate gallery manifest JSON for the web gallery page
    // This ensures the gallery always matches what compiles
    let manifest_path = root.join("demos/wasm/examples.json");
    let json = build_json(&examples);
    fs::write(&manifest_path, json).unwrap_or_else(|e| {
        eprintln!("cargo:warning=Failed to write gallery manifest: {}", e);
    });

    // Tell Cargo to re-run build.rs if any shared common/ file changes
    for lib in ["bevy_gradmesh", "bevy_composable_dragging"] {
        let common_dir = libs.join(format!("{}/examples/common", lib));
        println!("cargo:rerun-if-changed={}", common_dir.display());
        if let Ok(entries) = fs::read_dir(&common_dir) {
            for entry in entries.flatten() {
                if entry.path().extension().is_some_and(|e| e == "rs") {
                    println!("cargo:rerun-if-changed={}", entry.path().display());
                }
            }
        }
    }

    println!("cargo:warning=Generated {} example wrappers", gradmesh.len() + dragging.len());
}

fn resolve_example_entry(libs: &Path, lib: &str, name: &str) -> (PathBuf, bool) {
    let single = libs.join(format!("{}/examples/{}.rs", lib, name));
    if single.is_file() {
        return (single, false);
    }
    let dir_main = libs.join(format!("{}/examples/{}/main.rs", lib, name));
    if dir_main.is_file() {
        return (dir_main, true);
    }
    panic!(
        "Example {}/{} not found at {} or {}",
        lib,
        name,
        single.display(),
        dir_main.display()
    );
}

fn write_example_module(
    examples_dir: &Path,
    mod_name: &str,
    entry_path: &Path,
    is_dir: bool,
    wrapper: &str,
) {
    let single_out = examples_dir.join(format!("{}.rs", mod_name));
    let dir_out = examples_dir.join(mod_name);

    if is_dir {
        let _ = fs::remove_file(&single_out);
        fs::create_dir_all(&dir_out).unwrap();
        fs::write(dir_out.join("mod.rs"), wrapper).unwrap();

        let src_dir = entry_path.parent().unwrap();
        println!("cargo:rerun-if-changed={}", src_dir.display());
        println!("cargo:rerun-if-changed={}", entry_path.display());

        let mod_prefix = format!("crate::examples::{}::", mod_name);
        for entry in fs::read_dir(src_dir).unwrap().flatten() {
            let path = entry.path();
            if path.extension().is_some_and(|e| e == "rs")
                && path.file_name().is_some_and(|f| f != "main.rs")
            {
                println!("cargo:rerun-if-changed={}", path.display());
                let content = fs::read_to_string(&path).unwrap();
                let rewritten = rewrite_crate_paths(&content, &mod_prefix);
                fs::write(dir_out.join(entry.file_name()), rewritten).unwrap();
            }
        }
    } else {
        let _ = fs::remove_dir_all(&dir_out);
        fs::write(&single_out, wrapper).unwrap();
        println!("cargo:rerun-if-changed={}", entry_path.display());
    }
}

fn rewrite_crate_paths(content: &str, mod_prefix: &str) -> String {
    let mut out = String::with_capacity(content.len());
    let mut rest = content;
    while let Some(idx) = rest.find("crate::") {
        let prev_is_ident = idx > 0
            && rest[..idx]
                .chars()
                .next_back()
                .is_some_and(|c| c.is_ascii_alphanumeric() || c == '_');
        out.push_str(&rest[..idx]);
        if prev_is_ident {
            out.push_str("crate::");
        } else {
            out.push_str(mod_prefix);
        }
        rest = &rest[idx + "crate::".len()..];
    }
    out.push_str(rest);
    out
}

fn format_title(name: &str) -> String {
    name.replace('_', " ")
        .split_whitespace()
        .map(|w| {
            let mut c = w.chars();
            match c.next() {
                None => String::new(),
                Some(first) => {
                    let upper = first.to_ascii_uppercase();
                    format!("{}{}", upper, c.as_str().to_ascii_lowercase())
                }
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn build_json(examples: &[(&str, &str, String, String)]) -> String {
    let mut out = String::from("[\n");
    for (i, (name, lib, title, source)) in examples.iter().enumerate() {
        if i > 0 {
            out.push_str(",\n");
        }
        out.push_str("  {\"name\":\"");
        out.push_str(name);
        out.push_str("\",\"lib\":\"");
        out.push_str(lib);
        out.push_str("\",\"title\":\"");
        out.push_str(title);
        out.push_str("\",\"source\":\"");
        out.push_str(source);
        out.push('"');
        out.push('}');
    }
    out.push_str("\n]");
    out
}

fn generate_wrapper(lib: &str, name: &str, example_path: &Path) -> String {
    let text = fs::read_to_string(example_path)
        .unwrap_or_else(|e| panic!("Failed to read {}: {}", example_path.display(), e));
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .parent()
        .unwrap();
    let common_dir = root.join(format!("libs/{}/examples/common", lib));

    // Read all .rs files in common/ except mod.rs and inline them as submodules
    let entries: Vec<_> = fs::read_dir(&common_dir)
        .unwrap_or_else(|e| panic!("Failed to read common dir: {}", e))
        .filter_map(|e| e.ok())
        .filter(|e| {
            let path = e.path();
            let ext = path.extension().unwrap_or_default();
            ext == "rs" && path.file_name().unwrap_or_default() != "mod.rs"
        })
        .collect();

    let mut common_inner = String::new();
    for entry in &entries {
        let file_name = entry.file_name();
        let module_name = file_name
            .to_string_lossy()
            .trim_end_matches(".rs")
            .to_string();
        let content = fs::read_to_string(entry.path())
            .unwrap_or_else(|e| panic!("Failed to read {}: {}", entry.path().display(), e));
        common_inner.push_str(&format!("pub mod {} {{\n{}\n}}\n", module_name, content));
    }

    // Read mod.rs and keep only function bodies, stripping mod declarations, doc comments,
    // and #[cfg(test)] attributes
    let mod_rs_path = common_dir.join("mod.rs");
    let mod_rs_text = fs::read_to_string(&mod_rs_path)
        .unwrap_or_else(|e| panic!("Failed to read {}: {}", mod_rs_path.display(), e));
    let mod_lines: Vec<&str> = mod_rs_text.lines().collect();
    let mut mod_rs_cleaned = Vec::new();
    let mut mi = 0;
    while mi < mod_lines.len() {
        let ml = mod_lines[mi];
        let ms = ml.trim();
        if ms.starts_with("//!") || ms.starts_with("/*!") || ms.starts_with("*/")
            || ms.starts_with("#![")
            || ms == "#[cfg(test)]"
            || (ms.starts_with("pub mod ") && ms.ends_with(';'))
            || (ms.starts_with("mod ") && ms.ends_with(';'))
        {
            mi += 1;
            continue;
        }
        mod_rs_cleaned.push(ml.to_string());
        mi += 1;
    }
    let mod_rs_cleaned = mod_rs_cleaned.join("\n");

    // Strip `mod common;` and `fn main()` from the example; keep everything else including `pub fn run`
    let cleaned = strip_mod_common_and_main(&text);
    format!(
        "// Auto-generated wrapper for {}/{}\n\
         mod common {{\n\
         {}\n\
         {}\n\
         }}\n\
         {}",
        lib, name, common_inner, mod_rs_cleaned, cleaned
    )
}

/// Remove `mod common;`, `fn main()`, and dangling inner doc comments from example source
/// so the wrapper can inline common/ and call `pub fn run(app)` directly.
fn strip_mod_common_and_main(text: &str) -> String {
    let lines: Vec<&str> = text.lines().collect();
    let mut result = Vec::new();
    let mut i = 0;

    while i < lines.len() {
        let stripped = lines[i].trim();

        // Skip `#[path = "..."] mod common;` two-line pattern
        if stripped.starts_with("#[path = ") && i + 1 < lines.len() {
            if lines[i + 1].trim() == "mod common;" {
                i += 2;
                continue;
            }
        }

        // Skip `mod common;`
        if stripped == "mod common;" {
            i += 1;
            continue;
        }

        // Skip dangling inner doc comments left after mod common removal
        if stripped.starts_with("//!") || stripped == "/*!" || stripped == "*/" {
            i += 1;
            continue;
        }

        // Skip inner attributes like #![cfg_attr(...)] that become dangling
        if stripped.starts_with("#![") {
            let mut depth = 0;
            let mut j = i;
            while j < lines.len() {
                for ch in lines[j].chars() {
                    if ch == '(' { depth += 1; }
                    else if ch == ')' { depth -= 1; }
                }
                if depth <= 0 && j >= i {
                    i = j + 1;
                    break;
                }
                j += 1;
            }
            if depth > 0 {
                i = lines.len();
            }
            continue;
        }

        // Skip `fn main() { ... }` by tracking brace depth
        if stripped.starts_with("fn main()") {
            let mut depth = 0;
            let mut j = i;
            while j < lines.len() {
                for ch in lines[j].chars() {
                    if ch == '{' { depth += 1; }
                    else if ch == '}' { depth -= 1; }
                }
                if depth == 0 && j > i {
                    i = j + 1;
                    break;
                }
                j += 1;
            }
            if depth > 0 {
                i = lines.len();
            }
            continue;
        }

        // Skip `#[cfg(test)] mod tests { ... }`
        if stripped == "#[cfg(test)]" && i + 1 < lines.len() {
            if lines[i + 1].trim().starts_with("mod tests") {
                let mut depth = 0;
                let mut j = i;
                while j < lines.len() {
                    for ch in lines[j].chars() {
                        if ch == '{' { depth += 1; }
                        else if ch == '}' { depth -= 1; }
                    }
                    if depth == 0 && j > i {
                        i = j + 1;
                        break;
                    }
                    j += 1;
                }
                if depth > 0 {
                    i = lines.len();
                }
                continue;
            }
        }

        result.push(lines[i].to_string());
        i += 1;
    }

    result.join("\n")
}
