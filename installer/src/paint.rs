//! A small canvas: pictures, light beams, text. No browser and no graphics card needed.
#![allow(clippy::too_many_arguments)] // position, size, colour and strength are all needed to draw
use ab_glyph::{Font, FontRef, GlyphId, PxScale, ScaleFont, VariableFont, point};
use windows::{
    Win32::{
        Graphics::Imaging::*,
        System::Com::{CLSCTX_INPROC_SERVER, CoCreateInstance},
    },
    core::Result,
};

pub type Color = [u8; 3]; // blue, green, red, as Windows keeps them
pub const fn color(rgb: u32) -> Color {
    [rgb as u8, (rgb >> 8) as u8, (rgb >> 16) as u8]
}

/// Loads a picture in exactly the size it is shown in
pub fn picture(data: &[u8], w: usize, h: usize) -> Result<Vec<[u8; 4]>> {
    unsafe {
        let factory: IWICImagingFactory = CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER)?;
        let stream = factory.CreateStream()?;
        stream.InitializeFromMemory(data)?;
        let frame = factory.CreateDecoderFromStream(&stream, std::ptr::null(), WICDecodeMetadataCacheOnDemand)?.GetFrame(0)?;
        let plain = factory.CreateFormatConverter()?;
        plain.Initialize(&frame, &GUID_WICPixelFormat32bppPBGRA, WICBitmapDitherTypeNone, None, 0.0, WICBitmapPaletteTypeCustom)?;
        let scaled = factory.CreateBitmapScaler()?;
        scaled.Initialize(&plain, w as u32, h as u32, WICBitmapInterpolationModeFant)?;
        let mut out = vec![[0u8; 4]; w * h];
        scaled.CopyPixels(std::ptr::null(), (w * 4) as u32, out.as_flattened_mut())?;
        Ok(out)
    }
}

pub struct Canvas {
    pub w: usize,
    pub h: usize,
    pub px: Vec<[u8; 4]>,
}

fn mix(a: u8, b: u8, t: f32) -> u8 {
    (a as f32 + (b as f32 - a as f32) * t + 0.5) as u8
}

impl Canvas {
    pub fn new(w: usize, h: usize) -> Self {
        Self { w, h, px: vec![[0; 4]; w * h] }
    }

    fn blend(&mut self, x: i32, y: i32, c: Color, t: f32) {
        if t > 0.0 && x >= 0 && y >= 0 && (x as usize) < self.w && (y as usize) < self.h {
            let p = &mut self.px[y as usize * self.w + x as usize];
            for k in 0..3 {
                p[k] = mix(p[k], c[k], t.min(1.0));
            }
        }
    }

    /// Light adds up, so crossing beams get brighter
    pub fn beam(&mut self, a: [f32; 2], b: [f32; 2], width: f32, c: Color, power: f32) {
        let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
        let steep = dy.abs() > dx.abs();
        let (from, to, side, slope) = if steep { (a[1], b[1], a[0], dx / dy) } else { (a[0], b[0], a[1], if dx == 0.0 { 0.0 } else { dy / dx }) };
        let (low, high) = (from.min(to), from.max(to));
        for m in low.floor() as i32..=high.floor() as i32 {
            let part = (high.min(m as f32 + 1.0) - low.max(m as f32)).clamp(0.0, 1.0);
            let middle = side + (m as f32 + 0.5 - from) * slope;
            let reach = width / 2.0 + 0.5;
            for n in (middle - reach).floor() as i32..=(middle + reach).floor() as i32 {
                let cover = (reach - (n as f32 + 0.5 - middle).abs()).clamp(0.0, 1.0) * part * power;
                let (x, y) = if steep { (n, m) } else { (m, n) };
                if cover > 0.0 && x >= 0 && y >= 0 && (x as usize) < self.w && (y as usize) < self.h {
                    let p = &mut self.px[y as usize * self.w + x as usize];
                    for k in 0..3 {
                        p[k] = p[k].saturating_add((c[k] as f32 * cover) as u8);
                    }
                }
            }
        }
    }

    /// A box whose left edge may lean by `lean` pixels, like the launch button of the app
    pub fn area(&mut self, x: f32, y: f32, w: f32, h: f32, lean: f32, c: Color, t: f32) {
        for row in y.floor() as i32..(y + h).ceil() as i32 {
            let v = (y + h).min(row as f32 + 1.0) - y.max(row as f32);
            let left = x + lean * (1.0 - (row as f32 + 0.5 - y) / h);
            for col in left.floor() as i32..(x + w).ceil() as i32 {
                let u = ((x + w).min(col as f32 + 1.0) - left.max(col as f32)).clamp(0.0, 1.0);
                self.blend(col, row, c, u * v * t);
            }
        }
    }

    /// A plain line with soft edges, for icons
    pub fn stroke(&mut self, a: [f32; 2], b: [f32; 2], width: f32, c: Color) {
        let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
        let long = (dx * dx + dy * dy).max(0.001);
        for y in (a[1].min(b[1]) - width) as i32..=(a[1].max(b[1]) + width) as i32 {
            for x in (a[0].min(b[0]) - width) as i32..=(a[0].max(b[0]) + width) as i32 {
                let (px, py) = (x as f32 + 0.5 - a[0], y as f32 + 0.5 - a[1]);
                let t = ((px * dx + py * dy) / long).clamp(0.0, 1.0);
                let far = (px - t * dx).hypot(py - t * dy);
                self.blend(x, y, c, width / 2.0 + 0.5 - far);
            }
        }
    }

    pub fn stamp(&mut self, picture: &[[u8; 4]], w: usize, x: usize, y: usize) {
        for (row, line) in picture.chunks(w).enumerate() {
            for (p, s) in self.px[(y + row) * self.w + x..][..w].iter_mut().zip(line) {
                for k in 0..3 {
                    p[k] = s[k].saturating_add((p[k] as u32 * (255 - s[3] as u32) / 255) as u8);
                }
            }
        }
    }

    /// Returns where the text ends
    pub fn text(&mut self, face: &Face, size: f32, x: f32, baseline: f32, text: &str, c: Color, t: f32) -> f32 {
        let scaled = face.0.as_scaled(face.scale(size));
        let mut pen = x;
        let mut before: Option<GlyphId> = None;
        for ch in text.chars() {
            let id = scaled.glyph_id(ch);
            pen += before.map_or(0.0, |b| scaled.kern(b, id));
            if t > 0.0
                && let Some(o) = face.0.outline_glyph(id.with_scale_and_position(scaled.scale(), point(pen, baseline)))
            {
                let b = o.px_bounds();
                o.draw(|gx, gy, cover| self.blend(b.min.x as i32 + gx as i32, b.min.y as i32 + gy as i32, c, cover * t));
            }
            pen += scaled.h_advance(id);
            before = Some(id);
        }
        pen
    }
}

pub struct Face(FontRef<'static>);

impl Face {
    pub fn new(weight: f32, stretch: f32) -> Self {
        let mut font = FontRef::try_from_slice(include_bytes!("../../brand/fonts/Saira.ttf")).expect("font");
        font.set_variation(b"wght", weight);
        font.set_variation(b"wdth", stretch);
        Self(font)
    }

    /// Sizes mean the same as in CSS
    fn scale(&self, size: f32) -> PxScale {
        PxScale::from(size * self.0.height_unscaled() / self.0.units_per_em().unwrap_or(1000.0))
    }

    pub fn width(&self, size: f32, text: &str) -> f32 {
        let s = self.0.as_scaled(self.scale(size));
        text.chars().map(|c| s.h_advance(s.glyph_id(c))).sum()
    }

    /// Shortens a path in the middle, its start and end say the most
    pub fn fit(&self, size: f32, text: &str, room: f32) -> String {
        if self.width(size, text) <= room {
            return text.into();
        }
        let chars: Vec<char> = text.chars().collect();
        (0..chars.len())
            .rev()
            .map(|n| chars[..n / 2].iter().chain(&['…']).chain(&chars[chars.len() - n.div_ceil(2)..]).collect::<String>())
            .find(|s| self.width(size, s) <= room)
            .unwrap_or_default()
    }
}
