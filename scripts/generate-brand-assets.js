/**
 * Generates Orbitly's app icon, Android adaptive-icon layers, splash image, favicon and in-app
 * brand mark (T41).
 *
 * Usage: node scripts/generate-brand-assets.js
 *
 * The artwork is drawn from simple shapes (signed distance functions) with supersampled
 * anti-aliasing and written as RGBA PNGs with Node's built-in zlib, so it needs no image
 * dependency. Re-run it after changing the design; it overwrites the files in assets/images/.
 *
 * Design: a violet planet (theme `primary`) circled by a tilted cyan orbit (theme `accent`) that
 * passes behind the planet at the top and in front of it at the bottom, with a small white moon
 * on the front of the orbit. The background is the app's deep-space colour (#0B0D17).
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.join(__dirname, '..', 'assets', 'images');

// Theme tokens (src/constants/theme.ts, dark palette).
const SPACE = hex('#0B0D17');
const SURFACE_ELEVATED = hex('#1F2640');
const PRIMARY = hex('#8C7CFF');
const ACCENT = hex('#3DD6F5');
const TEXT = hex('#F4F6FF');
const PLANET_LIGHT = hex('#B9AEFF');
const PLANET_DARK = hex('#4C3AC8');
const RING_LIGHT = hex('#A6F0FF');

// ---------------------------------------------------------------------------
// Maths helpers
// ---------------------------------------------------------------------------

function hex(value) {
  const n = parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clamp(x, lo, hi) {
  return Math.min(hi, Math.max(lo, x));
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Distance from p to the segment a–b. */
function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/**
 * Distance from p to a circular arc (centre c, radius r) running anticlockwise in y-up maths
 * angles from `from` to `to` (radians). Coordinates here are y-down, so angles are mirrored.
 */
function arcDistance(px, py, cx, cy, r, from, to) {
  const angle = Math.atan2(-(py - cy), px - cx);
  let rel = angle - from;
  while (rel < 0) rel += Math.PI * 2;
  if (rel <= to - from) return Math.abs(Math.hypot(px - cx, py - cy) - r);
  const ex1 = cx + r * Math.cos(from);
  const ey1 = cy - r * Math.sin(from);
  const ex2 = cx + r * Math.cos(to);
  const ey2 = cy - r * Math.sin(to);
  return Math.min(Math.hypot(px - ex1, py - ey1), Math.hypot(px - ex2, py - ey2));
}

// ---------------------------------------------------------------------------
// The emblem: planet + tilted orbit + moon
// ---------------------------------------------------------------------------

/**
 * Builds the emblem centred at (cx, cy) with planet radius `s`. Everything else scales from s.
 * Returns a function that paints one sample onto `dst` ([r, g, b, a], straight alpha) and an
 * `extent` (the furthest painted point from the centre) for safe-zone checks.
 */
function createEmblem(cx, cy, s, { monochrome = false } = {}) {
  const tilt = (-22 * Math.PI) / 180;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const ringA = s * 1.78; // orbit semi-major axis
  const ringB = s * 0.5; // orbit semi-minor axis
  const ringHalf = s * 0.1; // half stroke width
  const gap = s * 0.075; // dark gap separating front parts from what lies behind them
  const moonT = (40 * Math.PI) / 180; // moon position on the orbit (front half)
  const moonR = s * 0.17;
  const moonU = ringA * Math.cos(moonT);
  const moonV = ringB * Math.sin(moonT);
  const moonX = cx + moonU * cos - moonV * sin;
  const moonY = cy + moonU * sin + moonV * cos;

  // Approximate distance to the ellipse outline (Inigo Quilez's gradient-based estimate).
  function ringDistance(u, v) {
    const k0 = Math.hypot(u / ringA, v / ringB);
    const k1 = Math.hypot(u / (ringA * ringA), v / (ringB * ringB));
    return k1 === 0 ? ringB : Math.abs((k0 * (k0 - 1)) / k1);
  }

  function paint(px, py, dst) {
    const dx = px - cx;
    const dy = py - cy;
    const u = dx * cos + dy * sin;
    const v = -dx * sin + dy * cos;
    const front = v > 0;
    const ringD = ringDistance(u, v);
    const moonD = Math.hypot(px - moonX, py - moonY);
    const planetD = Math.hypot(dx, dy);

    const onRing = ringD <= ringHalf && moonD > moonR + gap;
    const onMoon = moonD <= moonR;
    const nearFrontRing = front && ringD <= ringHalf + gap;
    const onPlanet = planetD <= s && !nearFrontRing && !(moonD <= moonR + gap);

    const ringColor = () => {
      if (monochrome) return [255, 255, 255];
      // Brighter where the orbit swings towards the viewer.
      return mix(ACCENT, RING_LIGHT, clamp(v / ringB, 0, 1) * 0.55);
    };

    let color = null;
    if (onMoon) {
      color = monochrome ? [255, 255, 255] : TEXT;
    } else if (onRing && front) {
      color = ringColor();
    } else if (onPlanet) {
      if (monochrome) {
        color = [255, 255, 255];
      } else {
        // Light from the top left: highlight → shadowed limb.
        const lx = dx / s + 0.45;
        const ly = dy / s + 0.5;
        const t = clamp(Math.hypot(lx, ly) / 1.75, 0, 1);
        color = mix(PLANET_LIGHT, PLANET_DARK, t * t * (3 - 2 * t));
      }
    } else if (onRing) {
      color = ringColor();
      // The far side of the orbit is slightly dimmer.
      if (!monochrome) color = mix(color, SPACE, 0.3);
    }
    if (color) {
      dst[0] = color[0];
      dst[1] = color[1];
      dst[2] = color[2];
      dst[3] = 1;
    }
  }

  // Farthest painted point: the orbit's horizontal extremes or the planet.
  const extent = Math.max(s, ringA + ringHalf, Math.hypot(moonX - cx, moonY - cy) + moonR);
  return { paint, extent };
}

// ---------------------------------------------------------------------------
// The wordmark: "Orbitly" in monoline geometric strokes
// ---------------------------------------------------------------------------

/**
 * Builds "Orbitly" with x-height `h`, baseline at y = `baseline`, horizontally centred on cx.
 * Letters are round-capped strokes in units of the x-height (y-up within the glyph).
 */
function createWordmark(cx, baseline, h) {
  const stroke = 0.22; // stroke width (x-height units)
  const asc = 1.42; // ascender / cap height
  const gapX = 0.36; // space between glyph outlines
  const shapes = []; // { type: 'seg'|'arc'|'dot', ... } in glyph units, y-up
  let x = 0;
  const half = stroke / 2;

  // O: a full ring, cap height.
  {
    const r = (asc - stroke) / 2;
    shapes.push({ type: 'arc', cx: x + half + r, cy: half + r, r, from: 0, to: Math.PI * 2 });
    x += stroke + 2 * r + gapX;
  }
  // r: stem + shoulder.
  {
    const sx = x + half;
    shapes.push({ type: 'seg', ax: sx, ay: 0 + half, bx: sx, by: 1 - half });
    const r = 0.44;
    shapes.push({ type: 'arc', cx: sx + r, cy: 1 - half - r, r, from: Math.PI / 3, to: Math.PI });
    x += stroke + r + r * Math.cos(Math.PI / 3) + gapX * 0.8;
  }
  // b: ascender stem + bowl.
  {
    const sx = x + half;
    shapes.push({ type: 'seg', ax: sx, ay: half, bx: sx, by: asc - half });
    const r = (1 - stroke) / 2;
    shapes.push({ type: 'arc', cx: sx + r, cy: half + r, r, from: 0, to: Math.PI * 2 });
    x += stroke + 2 * r + gapX;
  }
  // i: stem + dot (the dot is drawn as an accent "star").
  {
    const sx = x + half;
    shapes.push({ type: 'seg', ax: sx, ay: half, bx: sx, by: 1 - half });
    shapes.push({ type: 'dot', cx: sx, cy: 1.3, r: stroke * 0.72, accent: true });
    x += stroke + gapX;
  }
  // t: stem + crossbar.
  {
    const sx = x + 0.26 + half;
    shapes.push({ type: 'seg', ax: sx, ay: half, bx: sx, by: 1.32 - half });
    shapes.push({ type: 'seg', ax: sx - 0.26, ay: 1 - half, bx: sx + 0.3, by: 1 - half });
    x += 0.26 + stroke + 0.3 + gapX * 0.8;
  }
  // l: ascender stem.
  {
    const sx = x + half;
    shapes.push({ type: 'seg', ax: sx, ay: half, bx: sx, by: asc - half });
    x += stroke + gapX * 0.9;
  }
  // y: two diagonals with a descender.
  {
    const left = x + half;
    const right = left + 0.82;
    const meetX = left + 0.41;
    shapes.push({ type: 'seg', ax: left, ay: 1 - half, bx: meetX, by: half });
    shapes.push({ type: 'seg', ax: right, ay: 1 - half, bx: meetX - 0.2, by: -0.45 + half });
    x += stroke + 0.82;
  }

  const width = x * h;
  const originX = cx - width / 2;
  const halfPx = half * h;

  function paint(px, py, dst) {
    // Convert to glyph units (y-up).
    const gx = (px - originX) / h;
    const gy = (baseline - py) / h;
    for (const shape of shapes) {
      let inside = false;
      if (shape.type === 'seg') {
        inside = segmentDistance(gx, gy, shape.ax, shape.ay, shape.bx, shape.by) * h <= halfPx;
      } else if (shape.type === 'arc') {
        // arcDistance expects y-down coordinates; mirror y.
        inside = arcDistance(gx, -gy, shape.cx, -shape.cy, shape.r, shape.from, shape.to) * h <= halfPx;
      } else {
        inside = Math.hypot(gx - shape.cx, gy - shape.cy) <= shape.r;
      }
      if (inside) {
        const color = shape.accent ? ACCENT : TEXT;
        dst[0] = color[0];
        dst[1] = color[1];
        dst[2] = color[2];
        dst[3] = 1;
        return;
      }
    }
  }

  // Bounding box in pixels, for safe-zone checks.
  const box = {
    left: originX - halfPx,
    right: originX + width + halfPx,
    top: baseline - asc * h,
    bottom: baseline + 0.45 * h,
  };
  return { paint, box, width };
}

// ---------------------------------------------------------------------------
// Backgrounds
// ---------------------------------------------------------------------------

function paintSpaceBackground(size) {
  // A soft violet glow behind the emblem fading to deep space, plus three faint stars.
  const stars = [
    [0.2, 0.22, 0.008],
    [0.8, 0.16, 0.006],
    [0.16, 0.8, 0.005],
  ];
  return (px, py, dst) => {
    const x = px / size;
    const y = py / size;
    const d = Math.hypot(x - 0.5, y - 0.46) / 0.72;
    const t = clamp(d, 0, 1);
    let color = mix(SURFACE_ELEVATED, SPACE, t * t * (3 - 2 * t));
    color = mix(color, PRIMARY, 0.1 * (1 - t));
    for (const [sx, sy, sr] of stars) {
      if (Math.hypot(x - sx, y - sy) <= sr) color = mix(color, TEXT, 0.85);
    }
    dst[0] = color[0];
    dst[1] = color[1];
    dst[2] = color[2];
    dst[3] = 1;
  };
}

// ---------------------------------------------------------------------------
// Rasteriser + PNG encoder
// ---------------------------------------------------------------------------

/** Renders `layers` (each paints over the sample) with n×n supersampling into RGBA bytes. */
function render(size, layers, samples = 4) {
  const out = Buffer.alloc(size * size * 4);
  const sample = [0, 0, 0, 0];
  const n = samples * samples;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          sample[0] = sample[1] = sample[2] = sample[3] = 0;
          const px = x + (sx + 0.5) / samples;
          const py = y + (sy + 0.5) / samples;
          for (const layer of layers) layer(px, py, sample);
          // Accumulate premultiplied colour.
          r += sample[0] * sample[3];
          g += sample[1] * sample[3];
          b += sample[2] * sample[3];
          a += sample[3];
        }
      }
      const i = (y * size + x) * 4;
      if (a > 0) {
        out[i] = Math.round(r / a);
        out[i + 1] = Math.round(g / a);
        out[i + 2] = Math.round(b / a);
      }
      out[i + 3] = Math.round((a / n) * 255);
    }
  }
  return out;
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let c = -1;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Encodes RGBA bytes as an 8-bit truecolour-with-alpha PNG. */
function encodePng(size, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // colour type: RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function write(name, size, layers, samples) {
  const file = path.join(OUT_DIR, name);
  fs.writeFileSync(file, encodePng(size, render(size, layers, samples)));
  console.log(`wrote assets/images/${name} (${size}x${size})`);
}

// ---------------------------------------------------------------------------
// Assets
// ---------------------------------------------------------------------------

const SIZE = 1024;
const C = SIZE / 2;

// App icon (iOS + default): opaque and full-bleed; the OS applies the mask.
{
  const emblem = createEmblem(C, C, SIZE * 0.215);
  write('icon.png', SIZE, [paintSpaceBackground(SIZE), emblem.paint]);
}

// Favicon (web; not a target platform, but it shouldn't show Expo branding).
{
  const size = 48;
  const emblem = createEmblem(size / 2, size / 2, size * 0.24);
  write('favicon.png', size, [paintSpaceBackground(size), emblem.paint], 8);
}

// Android adaptive icon (108 dp canvas). Launchers may crop to a 66 dp safe circle, so keep the
// emblem within radius 33/108 of the canvas.
{
  const safeRadius = SIZE * (33 / 108);
  const probe = createEmblem(C, C, 100);
  const scale = (safeRadius * 0.97) / probe.extent;
  const emblem = createEmblem(C, C, 100 * scale);
  const mono = createEmblem(C, C, 100 * scale, { monochrome: true });
  console.log(`adaptive emblem extent ${emblem.extent.toFixed(1)}px (safe radius ${safeRadius.toFixed(1)}px)`);
  write('android-icon-foreground.png', SIZE, [emblem.paint]);
  write('android-icon-background.png', SIZE, [paintSpaceBackground(SIZE)]);
  write('android-icon-monochrome.png', SIZE, [mono.paint]);
}

// Splash image: transparent, drawn on #0B0D17 by expo-splash-screen. Android 12+ shows it as the
// splash icon and masks everything outside the central circle (192 dp of a 288 dp canvas), so the
// emblem and wordmark stay inside the image's inscribed circle (with a margin).
{
  const emblem = createEmblem(C, SIZE * 0.375, SIZE * 0.128);
  const wordmark = createWordmark(C, SIZE * 0.72, SIZE * 0.082);
  const corners = [
    [wordmark.box.left, wordmark.box.top],
    [wordmark.box.right, wordmark.box.top],
    [wordmark.box.left, wordmark.box.bottom],
    [wordmark.box.right, wordmark.box.bottom],
  ];
  const wordmarkExtent = Math.max(...corners.map(([x, y]) => Math.hypot(x - C, y - C)));
  const emblemExtent = Math.hypot(0, SIZE * 0.375 - C) + emblem.extent;
  console.log(
    `splash content extent: emblem ≤ ${emblemExtent.toFixed(1)}px, wordmark ≤ ${wordmarkExtent.toFixed(1)}px (inscribed radius ${C}px)`,
  );
  write('splash-icon.png', SIZE, [emblem.paint, wordmark.paint]);
}

// In-app brand mark (Login screen): the emblem alone, tightly framed on a transparent background.
// Shown at 96 dp, so 288 px covers @3x screens.
{
  const size = 288;
  const probe = createEmblem(0, 0, 100);
  const emblem = createEmblem(size / 2, size / 2, 100 * ((size / 2 - 2) / probe.extent));
  write('brand-mark.png', size, [emblem.paint]);
}
