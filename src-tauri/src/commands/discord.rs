//! Shows on Discord what is being driven, over the local pipe of the Discord app.
use super::{bridge, game};
use crate::core::*;
use serde_json::{Value, json};
use std::io::{Read, Write};
use std::net::{IpAddr, SocketAddr};
use std::time::Duration;

/// The application at discord.com/developers. Its name is what stands after "Playing",
/// its icon is the picture. Empty means the feature is off and not offered.
const APP_ID: &str = "1586838068843913270";
const PAGE: &str = "https://github.com/beamlore/desktop-app";
/// Discord takes at most five updates in 20 seconds
const PAUSE: Duration = Duration::from_secs(5);

const HANDSHAKE: u32 = 0;
const FRAME: u32 = 1;
const PING: u32 = 3;
const PONG: u32 = 4;
const MAX_FRAME: usize = 1 << 20;

trait Pipe: Read + Write + Send {}
impl<T: Read + Write + Send> Pipe for T {}

struct Discord(Box<dyn Pipe>);

impl Discord {
    fn connect(app: &str) -> Res<Self> {
        Self::greet(open_pipe().ok_or("Discord is not running")?, app)
    }

    fn greet(pipe: Box<dyn Pipe>, app: &str) -> Res<Self> {
        let mut discord = Self(pipe);
        discord.send(HANDSHAKE, &json!({ "v": 1, "client_id": app }))?;
        discord.answer()?;
        Ok(discord)
    }

    fn show(&mut self, pid: u32, activity: &Value) -> Res<()> {
        self.send(FRAME, &json!({ "cmd": "SET_ACTIVITY", "nonce": new_id(), "args": { "pid": pid, "activity": activity } }))?;
        self.answer()
    }

    fn send(&mut self, op: u32, body: &Value) -> Res<()> {
        let body = body.to_string();
        let mut frame = Vec::with_capacity(body.len() + 8);
        frame.extend(op.to_le_bytes());
        frame.extend((body.len() as u32).to_le_bytes());
        frame.extend(body.as_bytes());
        self.0.write_all(&frame).map_err(err)
    }

    fn answer(&mut self) -> Res<()> {
        loop {
            let mut head = [0; 8];
            self.0.read_exact(&mut head).map_err(err)?;
            let [op, len] = [0, 4].map(|i| u32::from_le_bytes([head[i], head[i + 1], head[i + 2], head[i + 3]]));
            if len as usize > MAX_FRAME {
                return Err("Discord sent something unexpected".into());
            }
            let mut body = vec![0; len as usize];
            self.0.read_exact(&mut body).map_err(err)?;
            let body: Value = serde_json::from_slice(&body).map_err(err)?;
            match op {
                PING => self.send(PONG, &body)?,
                FRAME if body["evt"] != "ERROR" => return Ok(()),
                _ => return Err(format!("Discord refused: {body}")),
            }
        }
    }
}

#[cfg(windows)]
fn open_pipe() -> Option<Box<dyn Pipe>> {
    (0..10).find_map(|i| {
        let pipe = std::fs::OpenOptions::new().read(true).write(true).open(format!(r"\\.\pipe\discord-ipc-{i}")).ok()?;
        Some(Box::new(pipe) as Box<dyn Pipe>)
    })
}

#[cfg(not(windows))]
fn open_pipe() -> Option<Box<dyn Pipe>> {
    let dir = std::env::var_os("XDG_RUNTIME_DIR").map_or_else(std::env::temp_dir, Into::into);
    // Flatpak and Snap keep it one level deeper
    ["", "app/com.discordapp.Discord", "snap.discord"].iter().find_map(|sub| {
        (0..10).find_map(|i| {
            let pipe = std::os::unix::net::UnixStream::connect(dir.join(sub).join(format!("discord-ipc-{i}"))).ok()?;
            pipe.set_read_timeout(Some(PAUSE)).ok()?;
            Some(Box::new(pipe) as Box<dyn Pipe>)
        })
    })
}

fn count(n: u64, one: &str, many: &str) -> String {
    format!("{n} {}", if n == 1 { one } else { many })
}

/// Discord wants 2 to 128 characters
fn line(text: String) -> Option<String> {
    let text: String = text.trim().chars().take(128).collect();
    (text.chars().count() >= 2).then_some(text)
}

/// Without a name the game reports the address of a server, which is nobody's business
fn is_address(name: &str) -> bool {
    name.parse::<IpAddr>().is_ok() || name.parse::<SocketAddr>().is_ok()
}

fn activity(status: Option<&bridge::GameStatus>, mods: u64, since: i64) -> Value {
    let mut details = None;
    let mut state = (mods > 0).then(|| count(mods, "mod", "mods"));
    let mut party = None;

    if let Some(s) = status {
        let vehicle = s.vehicle.as_ref().and_then(|v| v.name.clone()).filter(|n| n != "Unknown");
        let level = s.level.as_ref().filter(|l| l.is_loaded).and_then(|l| l.name.clone());
        let online = s.multiplayer.as_ref();
        if let Some(m) = online.filter(|m| m.is_online) {
            let server = m.server_name.clone().filter(|n| !is_address(n));
            details = [vehicle, level].into_iter().flatten().reduce(|car, map| format!("{car} on {map}"));
            state = Some(server.unwrap_or("On a BeamMP server".into()));
            party = m.players.zip(m.max_players).filter(|(n, max)| *n > 0 && n <= max);
        } else if online.is_some_and(|m| m.is_connecting) {
            details = Some("Joining a server".into());
        } else if let Some(level) = level {
            details = Some(vehicle.map_or(level.clone(), |car| format!("{car} on {level}")));
            if let Some(d) = &s.drive {
                let km = (d.session.distance / 1000.0) as u64;
                let crashes = d.session.crashes as u64;
                let story = match (crashes, km) {
                    (0, 0) => None,
                    (0, _) => Some(format!("{km} km without a crash")),
                    (_, 0) => Some(count(crashes, "crash", "crashes")),
                    _ => Some(format!("{} in {km} km", count(crashes, "crash", "crashes"))),
                };
                state = [state, story].into_iter().flatten().reduce(|a, b| format!("{a}, {b}"));
            }
        } else {
            details = Some("In the menu".into());
        }
    }

    let mut a = json!({
        "type": 0,
        "timestamps": { "start": since },
        "buttons": [{ "label": "Get Beamlore", "url": PAGE }],
    });
    if let Some(text) = details.and_then(line) {
        a["details"] = text.into();
    }
    if let Some(text) = state.and_then(line) {
        a["state"] = text.into();
    }
    if let Some((n, max)) = party {
        a["party"] = json!({ "id": "beammp", "size": [n, max] });
    }
    a
}

/// Runs next to the window, which stops its own timers while the game covers it.
pub fn start() {
    if APP_ID.is_empty() {
        return;
    }
    std::thread::spawn(|| {
        let mut discord: Option<Discord> = None;
        let mut game: Option<(u32, i64)> = None;
        let mut shown = Value::Null;
        loop {
            let pid = if game::settings().discord { game::running_pid() } else { None };
            if game.map(|g| g.0) != pid {
                // Hanging up takes the activity off the profile
                discord = None;
                game = pid.map(|p| (p, now_millis()));
            }
            if let Some((pid, since)) = game {
                if discord.is_none() {
                    discord = Discord::connect(APP_ID).ok();
                    shown = Value::Null;
                }
                let next = activity(bridge::status().as_ref(), bridge::loaded_mods(), since);
                if let Some(d) = discord.as_mut().filter(|_| next != shown) {
                    match d.show(pid, &next) {
                        Ok(()) => shown = next,
                        Err(_) => discord = None,
                    }
                }
            }
            std::thread::sleep(PAUSE);
        }
    });
}

/// Nothing when this build has no Discord application
pub fn setting() -> Option<bool> {
    (!APP_ID.is_empty()).then(|| game::settings().discord)
}

#[tauri::command(async)]
pub fn set_discord(on: bool) -> Res<()> {
    game::change_settings(|s| s.discord = on)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;
    use std::sync::{Arc, Mutex};

    fn report(text: &str) -> bridge::GameStatus {
        serde_json::from_str(text).unwrap()
    }

    #[test]
    fn tells_the_story_of_a_drive() {
        let s = report(r#"{"level":{"isLoaded":true,"name":"Italy"},"vehicle":{"name":"Covet"},"drive":{"session":{"distance":42900,"crashes":3}}}"#);
        let a = activity(Some(&s), 12, 5);
        assert_eq!(a["details"], "Covet on Italy");
        assert_eq!(a["state"], "12 mods, 3 crashes in 42 km");
        assert_eq!(a["timestamps"]["start"], 5);
        let s = report(r#"{"level":{"isLoaded":true,"name":"Italy"},"drive":{"session":{"distance":8000}}}"#);
        let a = activity(Some(&s), 0, 5);
        assert_eq!((a["details"].as_str(), a["state"].as_str()), (Some("Italy"), Some("8 km without a crash")));
    }

    #[test]
    fn works_in_the_menu_and_without_the_companion() {
        let a = activity(Some(&report("{}")), 1, 0);
        assert_eq!((a["details"].as_str(), a["state"].as_str()), (Some("In the menu"), Some("1 mod")));
        let a = activity(None, 0, 0);
        assert!(a.get("details").is_none() && a.get("state").is_none());
    }

    #[test]
    fn shows_a_server_but_never_its_address() {
        let online = |name: &str| report(&format!(r#"{{"multiplayer":{{"isOnline":true,"serverName":"{name}","players":8,"maxPlayers":20}}}}"#));
        let a = activity(Some(&online("CaRP")), 3, 0);
        assert_eq!(a["state"], "CaRP");
        assert_eq!(a["party"]["size"], json!([8, 20]));
        for address in ["84.1.2.3:30814", "84.1.2.3", "[::1]:30814"] {
            assert_eq!(activity(Some(&online(address)), 3, 0)["state"], "On a BeamMP server");
        }
    }

    #[test]
    fn keeps_to_the_length_discord_allows() {
        assert_eq!(line("ä".repeat(200)).unwrap().chars().count(), 128);
        assert_eq!(line(" x ".into()), None);
    }

    struct Fake(Cursor<Vec<u8>>, Arc<Mutex<Vec<u8>>>);
    impl Read for Fake {
        fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
            self.0.read(buf)
        }
    }
    impl Write for Fake {
        fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
            self.1.lock().unwrap().write(buf)
        }
        fn flush(&mut self) -> std::io::Result<()> {
            Ok(())
        }
    }

    fn frames(list: &[(u32, &str)]) -> Vec<u8> {
        list.iter().flat_map(|(op, s)| [&op.to_le_bytes()[..], &(s.len() as u32).to_le_bytes(), s.as_bytes()].concat()).collect()
    }

    #[test]
    fn speaks_the_protocol() {
        let sent = Arc::new(Mutex::new(Vec::new()));
        let replies = frames(&[(FRAME, r#"{"evt":"READY"}"#), (PING, "{}"), (FRAME, r#"{"evt":null}"#), (FRAME, r#"{"evt":"ERROR"}"#)]);
        let mut d = Discord::greet(Box::new(Fake(Cursor::new(replies), sent.clone())), "1").unwrap();
        d.show(7, &json!({})).unwrap();
        let sent = sent.lock().unwrap().clone();
        assert!(sent.starts_with(&frames(&[(HANDSHAKE, r#"{"client_id":"1","v":1}"#)])));
        assert!(sent.ends_with(&frames(&[(PONG, "{}")])));
        assert!(String::from_utf8_lossy(&sent).contains(r#""pid":7"#));
        assert!(d.show(7, &json!({})).is_err());
    }

    /// Needs Discord. Only says hello, nothing shows up on the profile:
    /// `BEAMLORE_DISCORD_APP=<id> cargo test discord_answers -- --ignored`
    #[test]
    #[ignore]
    fn discord_answers() {
        Discord::connect(&std::env::var("BEAMLORE_DISCORD_APP").unwrap()).unwrap();
        assert!(Discord::connect("1").is_err());
    }
}
