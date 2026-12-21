// Verhindert unter Windows ein zusätzliches Konsolenfenster (auf dem Mac ohne Wirkung)
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    newsletter_studio_lib::run()
}
