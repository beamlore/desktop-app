#![windows_subsystem = "windows"]
mod paint;
mod setup;
mod view;

use paint::Canvas;
use std::{
    cell::RefCell,
    path::PathBuf,
    sync::mpsc::{Receiver, TryRecvError, channel},
    time::{Duration, Instant},
};
use view::{Part, Stage, View};
use windows::{
    Win32::{
        Foundation::*,
        Graphics::{Dwm::*, Gdi::*},
        System::{Com::*, LibraryLoader::*},
        UI::{Controls::{MARGINS, WM_MOUSELEAVE}, HiDpi::*, Input::KeyboardAndMouse::*, Shell::*, WindowsAndMessaging::*},
    },
    core::{BOOL, HSTRING, PCWSTR, Result, w},
};

const CLASS: PCWSTR = w!("BeamloreInstaller");
const TICK: usize = 1;

struct App {
    view: View,
    canvas: Canvas,
    last: Instant,
    moving: bool,
    tracking: bool,
    result: Option<Receiver<std::result::Result<(), String>>>,
    outcome: Option<std::result::Result<(), String>>,
}

// Windows calls `message` from inside other calls, so the app is only borrowed for a moment at a time
thread_local!(static APP: RefCell<Option<App>> = const { RefCell::new(None) });
fn with<R>(f: impl FnOnce(&mut App) -> R) -> Option<R> {
    APP.with(|a| a.try_borrow_mut().ok().and_then(|mut a| a.as_mut().map(f)))
}

fn main() {
    unsafe {
        let _ = SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_SYSTEM32);
    }
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.iter().any(|a| a == "/S") {
        // Passed on word for word, /D= has to stay last and without quotes
        std::process::exit(setup::silent(&args.join(" ")));
    }
    if let Err(e) = window() {
        let text = HSTRING::from(format!("The installer could not be shown: {e}"));
        unsafe { MessageBoxW(None, &text, w!("Beamlore"), MB_ICONERROR) };
        std::process::exit(1);
    }
}

fn window() -> Result<()> {
    unsafe {
        CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok()?;
        if let Ok(open) = FindWindowW(CLASS, None) {
            let _ = SetForegroundWindow(open);
            return Ok(());
        }
        let module = GetModuleHandleW(None)?;
        let icon = LoadIconW(Some(module.into()), PCWSTR(1 as _)).unwrap_or_default();
        RegisterClassExW(&WNDCLASSEXW {
            cbSize: size_of::<WNDCLASSEXW>() as u32,
            lpfnWndProc: Some(message),
            hInstance: module.into(),
            hIcon: icon,
            hIconSm: icon,
            hCursor: LoadCursorW(None, IDC_ARROW)?,
            lpszClassName: CLASS,
            ..Default::default()
        });

        // Opens in the middle of the screen the pointer is on
        let mut pointer = POINT::default();
        let _ = GetCursorPos(&mut pointer);
        let monitor = MonitorFromPoint(pointer, MONITOR_DEFAULTTOPRIMARY);
        let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
        let _ = GetMonitorInfoW(monitor, &mut info);
        let (mut dpi, mut dpi_y) = (96, 96);
        let _ = GetDpiForMonitor(monitor, MDT_EFFECTIVE_DPI, &mut dpi, &mut dpi_y);
        let (w, h) = view::size(dpi as f32 / 96.0);
        let r = info.rcWork;
        let (x, y) = ((r.left + r.right - w as i32) / 2, (r.top + r.bottom - h as i32) / 2);

        let mut animate = BOOL(1);
        let _ = SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION, 0, Some(&raw mut animate as _), Default::default());
        let before = setup::installed();
        let dir = before.as_ref().map_or_else(setup::default_dir, |b| b.dir.clone());
        let mut view = View::new(dpi as f32 / 96.0, dir, before, !animate.as_bool())?;
        view.app_open = setup::app_is_open();
        let title = HSTRING::from(view.heading());
        APP.set(Some(App { view, canvas: Canvas::new(w, h), last: Instant::now(), moving: true, tracking: false, result: None, outcome: None }));

        let hwnd = CreateWindowExW(
            WS_EX_APPWINDOW, CLASS, &title, WS_POPUP | WS_SYSMENU | WS_MINIMIZEBOX | WS_CAPTION, x, y, w as i32, h as i32, None, None, Some(module.into()), None,
        )?;
        let round = DWMWCP_ROUND;
        let _ = DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, (&raw const round).cast(), size_of_val(&round) as u32);
        let _ = DwmExtendFrameIntoClientArea(hwnd, &MARGINS { cyBottomHeight: 1, ..Default::default() });
        SetWindowPos(hwnd, None, x, y, w as i32, h as i32, SWP_FRAMECHANGED | SWP_NOZORDER | SWP_NOACTIVATE)?;
        let _ = ShowWindow(hwnd, SW_SHOWNORMAL);
        let _ = SetForegroundWindow(hwnd);

        let mut msg = MSG::default();
        loop {
            while PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() {
                if msg.message == WM_QUIT {
                    return Ok(());
                }
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
            if tick(hwnd) && !IsIconic(hwnd).as_bool() {
                let _ = DwmFlush(); // the pace of the screen
            } else if with(|a| a.result.is_some()).unwrap_or(false) {
                std::thread::sleep(Duration::from_millis(50));
            } else {
                let _ = WaitMessage();
            }
        }
    }
}

/// Moves the picture on and shows it. False when nothing moves
fn tick(hwnd: HWND) -> bool {
    let (moving, finished) = with(|a| {
        let mut finished = false;
        if let Some(r) = &a.result {
            match r.try_recv() {
                Ok(r) => (a.outcome, a.result) = (Some(r), None),
                Err(TryRecvError::Disconnected) => (a.outcome, a.result) = (Some(Err("The setup stopped. Try again".into())), None),
                Err(TryRecvError::Empty) => {}
            }
        }
        // The car is finished before the window says so, a mistake is shown at once
        if a.outcome.as_ref().is_some_and(|o| o.is_err() || a.view.complete())
            && let Some(o) = a.outcome.take()
        {
            a.view.go(o.map_or_else(Stage::Failed, |()| Stage::Done));
            finished = true;
            a.moving = true;
        }
        if a.moving {
            let dt = a.last.elapsed().as_secs_f32().min(0.05);
            a.last = Instant::now();
            a.moving = a.view.step(dt) || a.outcome.is_some();
            paint(hwnd, a);
        }
        (a.moving, finished)
    })
    .unwrap_or((false, false));
    if finished {
        name(hwnd);
        unsafe {
            if !IsWindowVisible(hwnd).as_bool() {
                let _ = DestroyWindow(hwnd);
            }
        }
    }
    moving
}

fn wake() {
    with(|a| {
        if !a.moving {
            a.last = Instant::now();
        }
        a.moving = true;
    });
}

/// Screen readers and the taskbar read the title
fn name(hwnd: HWND) {
    let title = with(|a| match &a.view.stage {
        Stage::Failed(why) => format!("{}. {why}", a.view.heading()),
        _ => format!("{} - Beamlore {}", a.view.heading(), setup::VERSION),
    });
    if let Some(t) = title {
        let _ = unsafe { SetWindowTextW(hwnd, &HSTRING::from(t)) };
    }
}

fn paint(hwnd: HWND, a: &mut App) {
    a.view.draw(&mut a.canvas);
    let (w, h) = (a.canvas.w as i32, a.canvas.h as i32);
    let info = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER { biSize: size_of::<BITMAPINFOHEADER>() as u32, biWidth: w, biHeight: -h, biPlanes: 1, biBitCount: 32, ..Default::default() },
        ..Default::default()
    };
    unsafe {
        let dc = GetDC(Some(hwnd));
        SetDIBitsToDevice(dc, 0, 0, w as u32, h as u32, 0, 0, 0, h as u32, a.canvas.px.as_ptr().cast(), &info, DIB_RGB_COLORS);
        ReleaseDC(Some(hwnd), dc);
    }
}

fn start(hwnd: HWND) {
    let (send, receive) = channel();
    let ready = with(|a| {
        a.view.go(Stage::Working);
        a.view.hover = None;
        a.result = Some(receive);
        a.view.dir.clone()
    });
    if let Some(dir) = ready {
        std::thread::spawn(move || send.send(setup::install(&dir)));
    }
    name(hwnd);
    wake();
}

fn choose(hwnd: HWND) -> Result<PathBuf> {
    unsafe {
        let dialog: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)?;
        dialog.SetOptions(FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_NOCHANGEDIR)?;
        dialog.SetTitle(w!("Where should Beamlore go?"))?;
        dialog.Show(Some(hwnd))?;
        let name = dialog.GetResult()?.GetDisplayName(SIGDN_FILESYSPATH)?;
        let path = PathBuf::from(name.to_string()?);
        CoTaskMemFree(Some(name.0.cast()));
        Ok(path)
    }
}

fn press(hwnd: HWND, part: Part) {
    match part {
        Part::Main => {
            let launch = with(|a| a.view.stage == Stage::Done || (a.view.stage == Stage::Ready && a.view.has_newer()));
            match launch {
                Some(true) if setup::launch() => {
                    let _ = unsafe { DestroyWindow(hwnd) };
                }
                Some(true) => {
                    with(|a| a.view.go(Stage::Failed("Beamlore could not be started. Install it again".into())));
                    name(hwnd);
                }
                Some(false) => start(hwnd),
                None => {}
            }
        }
        Part::Folder => {
            if let Ok(path) = choose(hwnd) {
                with(|a| a.view.dir = setup::dir_in(path));
            }
        }
    }
    wake();
}

extern "system" fn message(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    let spot = || (lp.0 as i16 as i32, (lp.0 >> 16) as i16 as i32);
    unsafe {
        match msg {
            // The whole window is ours, Windows only adds the shadow
            WM_NCCALCSIZE if wp.0 != 0 => return LRESULT(0),
            WM_NCACTIVATE => return DefWindowProcW(hwnd, msg, wp, LPARAM(-1)),
            WM_NCHITTEST => {
                let (x, y) = spot();
                let mut p = POINT { x, y };
                let _ = ScreenToClient(hwnd, &mut p);
                let hit = with(|a| a.view.at(p.x, p.y).is_some() || p.y > a.canvas.h as i32 * 4 / 5);
                return LRESULT(if hit == Some(false) { HTCAPTION } else { HTCLIENT } as isize);
            }
            WM_NCLBUTTONDBLCLK => return LRESULT(0),
            WM_ERASEBKGND => return LRESULT(1),
            WM_PAINT => {
                let _ = ValidateRect(Some(hwnd), None);
                wake();
                return LRESULT(0);
            }
            // Windows keeps the loop to itself while the window is dragged
            WM_ENTERSIZEMOVE => {
                SetTimer(Some(hwnd), TICK, 15, None);
            }
            WM_EXITSIZEMOVE => {
                let _ = KillTimer(Some(hwnd), TICK);
            }
            WM_TIMER => {
                tick(hwnd);
                return LRESULT(0);
            }
            WM_DPICHANGED => {
                let scale = (wp.0 & 0xffff) as f32 / 96.0;
                with(|a| {
                    if a.view.rescale(scale).is_ok() {
                        let (w, h) = a.view.size();
                        a.canvas = Canvas::new(w, h);
                    }
                });
                if let Some((w, h)) = with(|a| (a.canvas.w, a.canvas.h)) {
                    let r = &*(lp.0 as *const RECT);
                    let _ = SetWindowPos(hwnd, None, r.left, r.top, w as i32, h as i32, SWP_NOZORDER | SWP_NOACTIVATE);
                }
                wake();
                return LRESULT(0);
            }
            WM_MOUSEMOVE => {
                let (x, y) = spot();
                let changed = with(|a| {
                    let now = a.view.at(x, y);
                    let first = !std::mem::replace(&mut a.tracking, true);
                    (std::mem::replace(&mut a.view.hover, now) != now, first)
                });
                if let Some((changed, first)) = changed {
                    if first {
                        let _ = TrackMouseEvent(&mut TRACKMOUSEEVENT { cbSize: size_of::<TRACKMOUSEEVENT>() as u32, dwFlags: TME_LEAVE, hwndTrack: hwnd, dwHoverTime: 0 });
                    }
                    if changed {
                        wake();
                    }
                }
                return LRESULT(0);
            }
            WM_MOUSELEAVE => {
                with(|a| (a.view.hover, a.tracking) = (None, false));
                wake();
                return LRESULT(0);
            }
            WM_SETCURSOR if (lp.0 & 0xffff) as u32 == HTCLIENT => {
                let hand = with(|a| matches!(a.view.hover, Some(Part::Main | Part::Folder))).unwrap_or(false);
                SetCursor(LoadCursorW(None, if hand { IDC_HAND } else { IDC_ARROW }).ok());
                return LRESULT(1);
            }
            WM_LBUTTONDOWN => {
                let (x, y) = spot();
                with(|a| (a.view.pressed, a.view.focus) = (a.view.at(x, y), None));
                SetCapture(hwnd);
                wake();
                return LRESULT(0);
            }
            WM_LBUTTONUP => {
                let (x, y) = spot();
                // Letting go of the pointer clears what is pressed, so look first
                let hit = with(|a| a.view.pressed.take().filter(|p| a.view.at(x, y) == Some(*p))).flatten();
                let _ = ReleaseCapture();
                wake();
                if let Some(part) = hit {
                    press(hwnd, part);
                }
                return LRESULT(0);
            }
            WM_CAPTURECHANGED => {
                with(|a| a.view.pressed = None);
                wake();
                return LRESULT(0);
            }
            WM_KEYDOWN => {
                match VIRTUAL_KEY(wp.0 as u16) {
                    VK_TAB => {
                        let back = GetKeyState(VK_SHIFT.0 as i32) < 0;
                        with(|a| {
                            let parts = a.view.parts();
                            if parts.is_empty() {
                                return;
                            }
                            let next = match a.view.focus.and_then(|f| parts.iter().position(|p| *p == f)) {
                                Some(i) => (i + if back { parts.len() - 1 } else { 1 }) % parts.len(),
                                None => if back { parts.len() - 1 } else { 0 },
                            };
                            a.view.focus = Some(parts[next]);
                        });
                        wake();
                    }
                    // Held keys must not run through the next screen as well
                    VK_RETURN | VK_SPACE if lp.0 & (1 << 30) == 0 => {
                        let part = with(|a| a.view.focus.or(Some(Part::Main)).filter(|p| a.view.parts().contains(p))).flatten();
                        if let Some(part) = part {
                            press(hwnd, part);
                        }
                    }
                    VK_ESCAPE if with(|a| a.view.stage != Stage::Working) == Some(true) => {
                        let _ = PostMessageW(Some(hwnd), WM_CLOSE, WPARAM(0), LPARAM(0));
                    }
                    _ => {}
                }
                return LRESULT(0);
            }
            WM_CLOSE => {
                // Stopping half way would leave a broken Beamlore, so the setup finishes out of sight
                if with(|a| a.view.stage == Stage::Working) == Some(true) {
                    let _ = ShowWindow(hwnd, SW_HIDE);
                } else {
                    let _ = DestroyWindow(hwnd);
                }
                return LRESULT(0);
            }
            WM_DESTROY => {
                PostQuitMessage(0);
                return LRESULT(0);
            }
            _ => {}
        }
        DefWindowProcW(hwnd, msg, wp, lp)
    }
}
