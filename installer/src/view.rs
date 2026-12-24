//! What the window shows. Knows nothing about Windows, so it can be drawn anywhere.
use crate::{
    paint::{Canvas, Color, Face, color, picture},
    setup::{Installed, VERSION, newer},
};
use std::path::PathBuf;

pub const WIDTH: f32 = 760.0;
pub const HEIGHT: f32 = 480.0;
const BAR: f32 = 64.0;
const EDGE: f32 = 30.0;

// brand/tokens.css
const PANEL: Color = color(0x0c111b);
const RAISED: Color = color(0x151d2b);
const MIST: Color = color(0x93a3bb);
const ICE: Color = color(0xeaf3ff);
const XENON: Color = color(0x4da3ff);
const XENON_HOVER: Color = color(0x7cbcff);
const NIGHT: Color = color(0x05070c);
const EMBER: Color = color(0xff6a55);

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Part {
    Main,
    Folder,
}

#[derive(Clone, PartialEq, Debug)]
pub enum Stage {
    Ready,
    Working,
    Done,
    Failed(String),
}

struct Beam {
    a: [f32; 2],
    b: [f32; 2],
    from: f32,
    to: f32,
    tone: f32,
}

struct Art {
    dark: Vec<[u8; 4]>,
    lit: Vec<[u8; 4]>,
    empty: Vec<[u8; 4]>,
    /// How far along the car a point is, and whether it is the car at all
    along: Vec<[u8; 2]>,
    logo: Vec<[u8; 4]>,
    logo_w: usize,
}

pub struct View {
    pub stage: Stage,
    pub dir: PathBuf,
    pub before: Option<Installed>,
    pub app_open: bool,
    pub hover: Option<Part>,
    pub pressed: Option<Part>,
    pub focus: Option<Part>,
    pub still: bool,
    /// Outline drawn when the window opens, then how far the car is built, then its lights: 0 to 1
    intro: f32,
    built: f32,
    power: f32,
    ignition: f32,
    text: f32,
    beams: Vec<Beam>,
    art: Art,
    scale: f32,
    title: Face,
    strong: Face,
    plain: Face,
}

fn ease(t: f32) -> f32 {
    let t = t.clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

impl View {
    pub fn new(scale: f32, dir: PathBuf, before: Option<Installed>, still: bool) -> windows::core::Result<Self> {
        let numbers: Vec<f32> = include_bytes!("../art/beams.bin").as_chunks::<4>().0.iter().map(|b| f32::from_le_bytes(*b)).collect();
        let beams = numbers
            .as_chunks::<7>()
            .0
            .iter()
            .map(|n| Beam { a: [n[0], n[1]], b: [n[2], n[3]], from: n[4], to: n[5], tone: n[6] })
            .collect();
        Ok(Self {
            stage: Stage::Ready,
            dir,
            before,
            app_open: false,
            hover: None,
            pressed: None,
            focus: None,
            still,
            intro: if still { 1.0 } else { 0.0 },
            built: 0.0,
            power: 0.0,
            ignition: 1.0,
            text: 1.0,
            beams,
            art: Art::new(scale)?,
            scale,
            title: Face::new(700.0, 112.0),
            strong: Face::new(700.0, 100.0),
            plain: Face::new(500.0, 100.0),
        })
    }

    pub fn rescale(&mut self, scale: f32) -> windows::core::Result<()> {
        self.art = Art::new(scale)?;
        self.scale = scale;
        Ok(())
    }

    pub fn size(&self) -> (usize, usize) {
        size(self.scale)
    }

    pub fn go(&mut self, stage: Stage) {
        self.stage = stage;
        self.text = if self.still { 1.0 } else { 0.0 };
        if self.stage == Stage::Done {
            self.ignition = 0.0;
        }
        self.focus = self.focus.filter(|f| self.parts().contains(f));
    }

    /// The car is complete, so the end may be shown
    pub fn complete(&self) -> bool {
        self.built >= 0.9 || self.still
    }

    /// Moves everything on. Returns false when nothing moves any more
    pub fn step(&mut self, dt: f32) -> bool {
        let aim = match self.stage {
            Stage::Ready | Stage::Failed(_) => 0.0,
            Stage::Working => 0.92, // the nose and its lamps wait until the setup is through
            Stage::Done => 1.0,
        };
        if self.still {
            self.built = if self.stage == Stage::Done { 1.0 } else { 0.0 };
            self.power = self.built;
            return false;
        }
        self.intro = (self.intro + dt / 0.9).min(1.0);
        self.text = (self.text + dt / 0.22).min(1.0);
        let far = aim - self.built;
        self.built += far.clamp(-dt * 1.6, dt * 0.36);
        if self.stage == Stage::Done && self.built >= 1.0 {
            self.ignition = (self.ignition + dt / 0.55).min(1.0);
            let t = self.ignition * 0.55;
            // The lamps flicker like in the app
            self.power = if t < 0.07 { 0.8 } else if t < 0.16 { 0.08 } else if t < 0.22 { 0.65 } else if t < 0.3 { 0.15 } else { 1.0 };
        } else {
            self.power = 0.0;
        }
        self.intro < 1.0 || self.text < 1.0 || self.built != aim || (self.stage == Stage::Done && self.ignition < 1.0)
    }

    pub fn parts(&self) -> Vec<Part> {
        match self.stage {
            Stage::Working => vec![],
            Stage::Done => vec![Part::Main],
            _ if self.before.is_some() => vec![Part::Main],
            _ => vec![Part::Main, Part::Folder],
        }
    }

    /// Left, top, width and height
    fn place(&self, part: Part) -> [f32; 4] {
        match part {
            Part::Main => [WIDTH - 232.0, HEIGHT - BAR, 232.0, BAR],
            Part::Folder => {
                let x = EDGE + self.plain.width(16.0, &self.folder()) + 6.0;
                [x, HEIGHT - BAR + 10.0, self.strong.width(16.0, "Change") + 24.0, 44.0]
            }
        }
    }

    /// In real pixels
    pub fn at(&self, x: i32, y: i32) -> Option<Part> {
        let (x, y) = (x as f32 / self.scale, y as f32 / self.scale);
        self.parts().into_iter().find(|p| {
            let [l, t, w, h] = self.place(*p);
            x >= l && x < l + w && y >= t && y < t + h
        })
    }

    fn folder(&self) -> String {
        self.plain.fit(16.0, &self.dir.display().to_string(), 390.0)
    }

    pub fn has_newer(&self) -> bool {
        self.before.as_ref().is_some_and(|b| newer(&b.version, VERSION))
    }

    pub fn heading(&self) -> &'static str {
        match (&self.stage, &self.before) {
            (Stage::Working, _) => "Installing",
            (Stage::Done, _) => "Ready to drive",
            (Stage::Failed(_), _) => "Not installed",
            (_, None) => "Install Beamlore",
            (_, Some(b)) if b.version == VERSION || self.has_newer() => "Already here",
            _ => "Update Beamlore",
        }
    }

    pub fn detail(&self) -> String {
        match (&self.stage, &self.before) {
            (Stage::Working, _) => "This takes a few seconds".into(),
            (Stage::Done, _) => "Beamlore is in the Start menu and on your desktop".into(),
            (Stage::Failed(why), _) => why.clone(),
            (_, Some(b)) if self.has_newer() => format!("Version {} is installed, newer than this one", b.version),
            _ if self.app_open => "Beamlore is open. It will be closed when you continue".into(),
            (_, None) => "Launcher and mod manager for BeamNG.drive".into(),
            (_, Some(b)) if b.version == VERSION => format!("Version {VERSION} is installed. Install it again if something is broken"),
            (_, Some(b)) => format!("From version {} to {VERSION}. Your mods and profiles stay", b.version),
        }
    }

    pub fn button(&self) -> &'static str {
        match (&self.stage, &self.before) {
            (Stage::Working, _) => "One moment",
            (Stage::Done, _) => "Launch Beamlore",
            (Stage::Failed(_), _) => "Try again",
            (_, None) => "Install",
            _ if self.has_newer() => "Launch Beamlore",
            (_, Some(b)) if b.version == VERSION => "Install again",
            _ => "Update",
        }
    }

    pub fn draw(&self, c: &mut Canvas) {
        self.scene(c);
        let s = self.scale;
        let shown = ease(self.text);

        c.stamp(&self.art.logo, self.art.logo_w, (28.0 * s) as usize, (24.0 * s) as usize);

        // Heading, with a second line below that wraps before it reaches the car
        let rise = (1.0 - shown) * 6.0;
        let ink = if matches!(self.stage, Stage::Failed(_)) { EMBER } else { ICE };
        c.text(&self.title, 34.0 * s, (EDGE - 2.0) * s, (188.0 + rise) * s, self.heading(), ink, shown);
        for (i, line) in self.wrap(&self.detail(), 262.0).iter().enumerate() {
            c.text(&self.plain, 16.0 * s, EDGE * s, (220.0 + rise + i as f32 * 24.0) * s, line, MIST, shown);
        }

        // Bar with the one button that matters
        let top = HEIGHT - BAR;
        c.area(0.0, top * s, WIDTH * s, BAR * s, 0.0, PANEL, 1.0);
        let base = (top + BAR / 2.0 + 5.5) * s;
        if self.parts().contains(&Part::Folder) {
            c.text(&self.plain, 16.0 * s, EDGE * s, base, &self.folder(), MIST, 1.0);
            let [x, y, w, h] = self.place(Part::Folder);
            let ink = if self.hover == Some(Part::Folder) { XENON_HOVER } else { ICE };
            c.text(&self.strong, 16.0 * s, (x + 12.0) * s, base, "Change", ink, 1.0);
            self.ring(c, Part::Folder, [x, y, w, h], 0.0);
        } else {
            c.text(&self.plain, 16.0 * s, EDGE * s, base, &format!("Version {VERSION}"), MIST, 1.0);
        }

        let [x, y, w, h] = self.place(Part::Main);
        let (fill, ink) = match self.stage {
            Stage::Working => (RAISED, MIST),
            _ if self.pressed == Some(Part::Main) => (ICE, NIGHT),
            _ if self.hover == Some(Part::Main) => (XENON_HOVER, NIGHT),
            _ => (XENON, NIGHT),
        };
        c.area(x * s, y * s, w * s, h * s, 20.0 * s, fill, 1.0);
        let label = self.button();
        let middle = x + 10.0 + (w - 10.0) / 2.0 - self.strong.width(20.0, label) / 2.0;
        c.text(&self.strong, 20.0 * s, middle * s, (y + h / 2.0 + 7.0) * s, label, ink, 1.0);
        self.ring(c, Part::Main, [x + 5.0, y + 5.0, w - 10.0, h - 10.0], 18.0);
    }

    /// Shows where the keyboard is
    fn ring(&self, c: &mut Canvas, part: Part, [x, y, w, h]: [f32; 4], lean: f32) {
        if self.focus != Some(part) {
            return;
        }
        let s = self.scale;
        let ink = if part == Part::Main { NIGHT } else { XENON };
        let [a, b, d, e] = [[x + lean, y], [x + w, y], [x + w, y + h], [x, y + h]].map(|p| p.map(|v| v * s));
        for (p, q) in [(a, b), (b, d), (d, e), (e, a)] {
            c.stroke(p, q, 2.0 * s, ink);
        }
    }

    fn wrap(&self, text: &str, room: f32) -> Vec<String> {
        let mut lines = vec![String::new()];
        for word in text.split(' ') {
            let line = lines.last_mut().unwrap();
            let next = if line.is_empty() { word.into() } else { format!("{line} {word}") };
            if self.plain.width(16.0, &next) > room && !line.is_empty() {
                lines.push(word.into());
            } else {
                *line = next;
            }
        }
        lines
    }

    fn scene(&self, c: &mut Canvas) {
        // The front runs a little past both ends, so the car starts empty and ends whole
        const SOFT: f32 = 0.05;
        let front = -SOFT + ease_ends(self.built) * (1.0 + 2.0 * SOFT);
        let solid: Vec<u32> = (0..256).map(|v| (ease((front - v as f32 / 255.0) / SOFT) * 256.0) as u32).collect();
        // A thin line of light where the panels are being put on
        let busy = self.built > 0.0 && self.built < 1.0;
        let glow: Vec<u32> = (0..256)
            .map(|v| if busy { ((1.0 - (v as f32 / 255.0 - front).abs() / 0.022).max(0.0).powi(2) * 150.0) as u32 } else { 0 })
            .collect();
        let power = (self.power * 256.0) as u32;
        let art = &self.art;
        for (i, p) in c.px.iter_mut().enumerate() {
            let [v, on_car] = art.along[i];
            let t = solid[v as usize];
            // Edges are mixed with what is behind them and would light up too early
            let g = if on_car > 250 { glow[v as usize] } else { 0 };
            for k in 0..3 {
                let car = (art.dark[i][k] as u32 * (256 - power) + art.lit[i][k] as u32 * power) >> 8;
                let mixed = (art.empty[i][k] as u32 * (256 - t) + car * t) >> 8;
                p[k] = (mixed + ((XENON[k] as u32 * g) >> 8)).min(255) as u8;
            }
        }

        // The frame of the car: a faint outline first, bright just before the panels arrive
        let s = self.scale;
        let width = (0.55 * s).max(0.85);
        let drawn = ease_ends(self.intro) * 1.1;
        for b in &self.beams {
            let ahead = (b.from + b.to) / 2.0 - front;
            let covered = ease(-ahead / SOFT);
            if covered >= 1.0 {
                continue;
            }
            let near = if self.built > 0.0 { (1.0 - ahead.max(0.0) / 0.2).max(0.0) } else { 0.0 };
            let part = ((drawn - b.from) / 0.1).clamp(0.0, 1.0);
            let fresh = if self.intro < 1.0 { (1.0 - (drawn - b.from) / 0.35).clamp(0.0, 1.0) * 0.5 } else { 0.0 };
            let strength = b.tone * (0.2 + near * near * 0.75 + fresh) * (1.0 - covered);
            let end = [b.a[0] + (b.b[0] - b.a[0]) * part, b.a[1] + (b.b[1] - b.a[1]) * part];
            if part > 0.0 {
                c.beam(b.a.map(|v| v * s), end.map(|v| v * s), width, XENON, strength.min(1.0));
            }
        }
    }
}

/// Starts and ends gently, even speed in between
fn ease_ends(t: f32) -> f32 {
    t * 0.6 + ease(t) * 0.4
}

pub fn size(scale: f32) -> (usize, usize) {
    ((WIDTH * scale).round() as usize, (HEIGHT * scale).round() as usize)
}

impl Art {
    fn new(scale: f32) -> windows::core::Result<Self> {
        let (w, h) = size(scale);
        let logo_h = (24.0 * scale).round() as usize;
        let logo_w = (logo_h as f32 * 474.0 / 84.0).round() as usize;
        Ok(Self {
            dark: picture(include_bytes!("../art/dark.jpg"), w, h)?,
            lit: picture(include_bytes!("../art/lit.jpg"), w, h)?,
            empty: picture(include_bytes!("../art/empty.jpg"), w, h)?,
            along: picture(include_bytes!("../art/map.png"), w, h)?.iter().map(|p| [p[2], p[1]]).collect(),
            logo: picture(include_bytes!("../art/logo.png"), logo_w, logo_h)?,
            logo_w,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows::Win32::System::Com::{COINIT_APARTMENTTHREADED, CoInitializeEx};

    fn view(scale: f32, before: Option<&str>) -> View {
        let _ = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
        let before = before.map(|v| Installed { version: v.into(), dir: "C:\\Beamlore".into() });
        View::new(scale, "C:\\Users\\Sam\\AppData\\Local\\Beamlore".into(), before, false).unwrap()
    }

    fn run(v: &mut View, seconds: f32) -> bool {
        (0..(seconds * 60.0) as usize).fold(true, |_, _| v.step(1.0 / 60.0))
    }

    #[test]
    fn car_waits_for_the_setup_and_then_rests() {
        let mut v = view(1.0, None);
        assert!(!run(&mut v, 2.0), "still moving on the first screen");
        v.go(Stage::Working);
        run(&mut v, 20.0);
        assert!(v.complete() && v.built < 1.0 && v.power == 0.0);
        v.go(Stage::Done);
        assert!(!run(&mut v, 3.0), "still moving at the end");
        assert_eq!((v.built, v.power), (1.0, 1.0));
    }

    #[test]
    fn nothing_can_be_pressed_while_installing() {
        let mut v = view(1.0, None);
        assert_eq!(v.at(700, 450), Some(Part::Main));
        v.go(Stage::Working);
        assert_eq!(v.at(700, 450), None);
    }

    #[test]
    fn never_offers_to_go_back_to_an_older_version() {
        assert_eq!(view(1.0, Some("99.0.0")).button(), "Launch Beamlore");
        assert_eq!(view(1.0, Some("0.0.1")).button(), "Update");
        assert_eq!(view(1.0, Some(VERSION)).button(), "Install again");
    }

    #[test]
    fn long_paths_fit() {
        let mut v = view(1.0, None);
        v.dir = format!("D:\\{}\\Beamlore", "very long folder ".repeat(12)).into();
        assert!(v.place(Part::Folder)[0] + v.place(Part::Folder)[2] < v.place(Part::Main)[0]);
    }

    /// PREVIEW=<folder> cargo test preview, writes the screens as raw pictures
    #[test]
    fn preview() {
        let Some(folder) = std::env::var_os("PREVIEW").map(PathBuf::from) else { return };
        let save = |v: &View, name: &str| {
            let (w, h) = v.size();
            let mut c = Canvas::new(w, h);
            let start = std::time::Instant::now();
            v.draw(&mut c);
            println!("{name} {w}x{h} drawn in {:?}", start.elapsed());
            std::fs::write(folder.join(format!("{name}.{w}x{h}.raw")), c.px.as_flattened()).unwrap();
        };
        let mut v = view(2.0, None);
        run(&mut v, 0.45);
        save(&v, "0-opening");
        run(&mut v, 2.0);
        v.focus = Some(Part::Main);
        save(&v, "1-ready");
        v.go(Stage::Working);
        run(&mut v, 1.4);
        save(&v, "2-working");
        run(&mut v, 5.0);
        v.go(Stage::Done);
        run(&mut v, 3.0);
        save(&v, "3-done");
        v.go(Stage::Failed("Close Beamlore if it is open, or choose another folder, then try again".into()));
        run(&mut v, 3.0);
        save(&v, "4-failed");
        let mut v = view(1.0, Some("0.0.1"));
        run(&mut v, 3.0);
        save(&v, "5-update-small");
    }
}
