//! Everything that touches the computer: what is installed, installing, starting.
use std::{
    fs::{self, OpenOptions},
    hash::{BuildHasher, RandomState},
    io::Write,
    os::windows::{fs::OpenOptionsExt, process::CommandExt},
    path::{Path, PathBuf},
    process::Command,
};
use windows::Win32::{Foundation::CloseHandle, System::Diagnostics::ToolHelp::*};
use winreg::{RegKey, enums::*};

pub const VERSION: &str = env!("VERSION");
static SETUP: &[u8] = include_bytes!(env!("SETUP"));

const ENTRY: &str = concat!("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\", env!("PRODUCT"));
const WEBVIEW: &str = "Microsoft\\EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
const EXE: &str = concat!(env!("PRODUCT_LOWER"), ".exe");

pub struct Installed {
    pub version: String,
    pub dir: PathBuf,
}

pub fn installed() -> Option<Installed> {
    let key = RegKey::predef(HKEY_CURRENT_USER).open_subkey(ENTRY).ok()?;
    let dir = PathBuf::from(key.get_value::<String, _>("InstallLocation").ok()?.trim_matches('"'));
    dir.join(EXE).is_file().then_some(Installed { version: key.get_value("DisplayVersion").ok()?, dir })
}

pub fn default_dir() -> PathBuf {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join(env!("PRODUCT"))
}

/// The chosen folder may hold other things, so Beamlore always gets one of its own
pub fn dir_in(chosen: PathBuf) -> PathBuf {
    let own = chosen.file_name().is_some_and(|n| n.eq_ignore_ascii_case("beamlore"));
    if own { chosen } else { chosen.join("Beamlore") }
}

pub fn newer(a: &str, b: &str) -> bool {
    let parts = |v: &str| v.split(['.', '-', '+']).take(3).map(|p| p.parse().unwrap_or(0)).collect::<Vec<u32>>();
    parts(a) > parts(b)
}

pub fn app_is_open() -> bool {
    unsafe {
        let Ok(list) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return false };
        let mut p = PROCESSENTRY32W { dwSize: size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut more = Process32FirstW(list, &mut p).is_ok();
        let mut found = false;
        while more && !found {
            let end = p.szExeFile.iter().position(|c| *c == 0).unwrap_or(p.szExeFile.len());
            found = String::from_utf16_lossy(&p.szExeFile[..end]).eq_ignore_ascii_case(EXE);
            more = Process32NextW(list, &mut p).is_ok();
        }
        let _ = CloseHandle(list);
        found
    }
}

fn has_webview() -> bool {
    [(HKEY_LOCAL_MACHINE, "SOFTWARE\\WOW6432Node\\"), (HKEY_LOCAL_MACHINE, "SOFTWARE\\"), (HKEY_CURRENT_USER, "Software\\")]
        .iter()
        .filter_map(|(hive, start)| RegKey::predef(*hive).open_subkey(format!("{start}{WEBVIEW}")).ok()?.get_value::<String, _>("pv").ok())
        .any(|v| !v.is_empty() && v != "0.0.0.0")
}

/// Runs the setup out of a fresh folder that nobody else could have prepared
fn run(args: &[String]) -> std::io::Result<i32> {
    let temp = std::env::temp_dir().join(format!("beamlore-{:016x}", RandomState::new().hash_one(std::process::id())));
    fs::create_dir(&temp)?;
    let file = temp.join("setup.exe");
    let result = (|| {
        OpenOptions::new().write(true).create_new(true).open(&file)?.write_all(SETUP)?;
        // Readable for others, but not to be changed while it is needed
        let _hold = OpenOptions::new().read(true).share_mode(1).open(&file)?;
        let mut cmd = Command::new(&file);
        for a in args {
            cmd.raw_arg(a);
        }
        Ok(cmd.current_dir(&temp).status()?.code().unwrap_or(-1))
    })();
    let _ = fs::remove_file(&file);
    let _ = fs::remove_dir(&temp);
    result
}

/// `Beamlore-Installer.exe /S` works like the plain setup, for scripts and package managers
pub fn silent(args: &str) -> i32 {
    run(&[args.to_string()]).unwrap_or(1)
}

pub fn install(dir: &Path) -> Result<(), String> {
    let webview = has_webview();
    // The setup takes everything after /D= as the folder, without quotes
    let code = run(&["/S".into(), format!("/D={}", dir.display())]).map_err(|e| format!("The setup could not be started: {e}"))?;
    match installed() {
        Some(i) if code == 0 && i.version == VERSION => Ok(()),
        _ if !webview && !has_webview() => Err("Windows needs WebView2 for this. Check your internet connection and try again".into()),
        _ => Err("Close Beamlore if it is open, or choose another folder, then try again".into()),
    }
}

pub fn launch() -> bool {
    installed().is_some_and(|i| Command::new(i.dir.join(EXE)).current_dir(&i.dir).spawn().is_ok())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_versions() {
        assert!(newer("0.10.0", "0.9.9"));
        assert!(newer("1.0.0", "0.9"));
        assert!(!newer("0.2.0", "0.2.0"));
        assert!(!newer("0.2.0", "0.2.1"));
    }

    #[test]
    fn always_uses_its_own_folder() {
        assert_eq!(dir_in("D:\\Games".into()), PathBuf::from("D:\\Games\\Beamlore"));
        assert_eq!(dir_in("D:\\beamlore".into()), PathBuf::from("D:\\beamlore"));
        assert_eq!(dir_in("D:\\".into()), PathBuf::from("D:\\Beamlore"));
    }
}
