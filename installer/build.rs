use std::{env, fs, path::PathBuf};

fn main() {
    let features = env::var("CARGO_CFG_TARGET_FEATURE").unwrap_or_default();
    assert!(features.split(',').any(|f| f == "crt-static"), "build inside the installer folder, so that .cargo/config.toml counts");
    println!("cargo:rerun-if-changed=../package.json");
    println!("cargo:rerun-if-env-changed=BEAMLORE_SETUP");
    let package = fs::read_to_string("../package.json").expect("package.json");
    let version = package
        .lines()
        .find_map(|l| l.trim().strip_prefix("\"version\": \"")?.split('"').next())
        .expect("no version in package.json")
        .to_string();

    // The setup made by `pnpm tauri build` does the work, this program is its face
    let setup = env::var_os("BEAMLORE_SETUP").map(PathBuf::from).unwrap_or_else(|| {
        PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap())
            .join(format!("../src-tauri/target/release/bundle/nsis/Beamlore_{version}_x64-setup.exe"))
    });
    let setup = setup.canonicalize().unwrap_or_else(|_| panic!("{} is missing, run `pnpm tauri build` first", setup.display()));
    println!("cargo:rerun-if-changed={}", setup.display());
    println!("cargo:rustc-env=SETUP={}", setup.display());
    println!("cargo:rustc-env=VERSION={version}");
    // Tests install under another name and leave a real Beamlore alone
    println!("cargo:rerun-if-env-changed=BEAMLORE_PRODUCT");
    let product = env::var("BEAMLORE_PRODUCT").unwrap_or("Beamlore".into());
    println!("cargo:rustc-env=PRODUCT={product}");
    println!("cargo:rustc-env=PRODUCT_LOWER={}", product.to_lowercase());
    // Only load Windows' own libraries, never ones lying next to the download
    println!("cargo:rustc-link-arg-bins=/DEPENDENTLOADFLAG:0x800");

    let mut res = tauri_winres::WindowsResource::new();
    res.set_icon("../src-tauri/icons/icon.ico");
    res.set("ProductName", "Beamlore").set("FileDescription", "Beamlore Installer").set("ProductVersion", &version).set("FileVersion", &version);
    res.set_manifest(
        r#"<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges><requestedExecutionLevel level="asInvoker" uiAccess="false"/></requestedPrivileges></security></trustInfo>
  <compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1"><application><supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/></application></compatibility>
  <application xmlns="urn:schemas-microsoft-com:asm.v3"><windowsSettings>
    <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness>
    <longPathAware xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">true</longPathAware>
  </windowsSettings></application>
</assembly>"#,
    );
    res.compile().expect("resources");
}
