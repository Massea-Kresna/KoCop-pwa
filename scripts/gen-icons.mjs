/**
 * gen-icons.mjs  — Pure Node.js PNG generator (no extra dependencies)
 * Draws the KoCop quadcopter logo as 192×192 and 512×512 PNG files.
 *
 * Run: node scripts/gen-icons.mjs
 */

import { createWriteStream } from "fs";
import { createDeflate } from "zlib";
import { pipeline } from "stream/promises";
import { Readable, Writable } from "stream";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, "../public");

// ─── CRC32 ────────────────────────────────────────────────────────────────────
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ─── PNG chunk helpers ────────────────────────────────────────────────────────
function chunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crcBuf = crc32(Buffer.concat([typeBytes, data]));
  const crcOut = Buffer.alloc(4);
  crcOut.writeUInt32BE(crcBuf);
  return Buffer.concat([len, typeBytes, data, crcOut]);
}

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function ihdr(w, h) {
  const b = Buffer.alloc(13);
  b.writeUInt32BE(w, 0);
  b.writeUInt32BE(h, 4);
  b[8] = 8; // bit depth
  b[9] = 2; // colour type: truecolour
  return chunk("IHDR", b);
}

function adler32(data) {
  let s1 = 1, s2 = 0;
  for (const b of data) {
    s1 = (s1 + b) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  return (s2 << 16) | s1;
}

function deflateRaw(data) {
  // zlib wrapper: CMF=0x78 FLG=0x9C (best compression), adler32 at end
  const deflated = deflateSync(data);
  const out = Buffer.alloc(2 + deflated.length + 4);
  out[0] = 0x78; out[1] = 0x9c;
  deflated.copy(out, 2);
  const a = adler32(data);
  out.writeUInt32BE(a, 2 + deflated.length);
  return out;
}

// Sync deflate using node zlib (we need sync for simplicity)
import { deflateSync } from "zlib";

function idat(pixels, w, h) {
  // Build raw scanlines: each row starts with filter byte 0 (None)
  const scanlines = Buffer.alloc((1 + w * 3) * h);
  let offset = 0;
  for (let y = 0; y < h; y++) {
    scanlines[offset++] = 0; // filter None
    for (let x = 0; x < w; x++) {
      const pi = (y * w + x) * 3;
      scanlines[offset++] = pixels[pi];     // R
      scanlines[offset++] = pixels[pi + 1]; // G
      scanlines[offset++] = pixels[pi + 2]; // B
    }
  }
  const compressed = deflateSync(scanlines);
  return chunk("IDAT", compressed);
}

function iend() {
  return chunk("IEND", Buffer.alloc(0));
}

// ─── Drawing helpers ──────────────────────────────────────────────────────────
function drawCircle(pixels, w, cx, cy, r, color, fill = false, stroke = 0) {
  const rOuter = r;
  const rInner = r - stroke;
  for (let y = Math.max(0, Math.floor(cy - rOuter - 1)); y < Math.min(w, Math.ceil(cy + rOuter + 1)); y++) {
    for (let x = Math.max(0, Math.floor(cx - rOuter - 1)); x < Math.min(w, Math.ceil(cx + rOuter + 1)); x++) {
      const dx = x - cx, dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (fill ? dist <= rOuter + 0.5 : (dist <= rOuter + 0.5 && dist >= rInner - 0.5)) {
        const alpha = fill
          ? Math.min(1, rOuter + 0.5 - dist)
          : Math.min(1, Math.min(rOuter + 0.5 - dist, dist - (rInner - 0.5)));
        blendPixel(pixels, w, x, y, color, alpha);
      }
    }
  }
}

function drawRect(pixels, w, x0, y0, rw, rh, rx, color) {
  for (let y = y0; y < y0 + rh; y++) {
    for (let x = x0; x < x0 + rw; x++) {
      if (x < 0 || x >= w || y < 0 || y >= w) continue;
      // Basic rounded rect (approximate)
      const inCorner =
        (x < x0 + rx && y < y0 + rx && dist2(x, y, x0 + rx, y0 + rx) > rx * rx) ||
        (x > x0 + rw - rx - 1 && y < y0 + rx && dist2(x, y, x0 + rw - rx - 1, y0 + rx) > rx * rx) ||
        (x < x0 + rx && y > y0 + rh - rx - 1 && dist2(x, y, x0 + rx, y0 + rh - rx - 1) > rx * rx) ||
        (x > x0 + rw - rx - 1 && y > y0 + rh - rx - 1 && dist2(x, y, x0 + rw - rx - 1, y0 + rh - rx - 1) > rx * rx);
      if (!inCorner) blendPixel(pixels, w, x, y, color, 1);
    }
  }
}

function dist2(x, y, cx, cy) {
  return (x - cx) ** 2 + (y - cy) ** 2;
}

function drawLine(pixels, w, x0, y0, x1, y1, strokeW, color) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy);
  const nx = -dy / len, ny = dx / len;
  const steps = Math.ceil(len * 2);
  const half = strokeW / 2;

  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const mx = x0 + dx * t, my = y0 + dy * t;
    for (let py = Math.floor(my - half - 1); py <= Math.ceil(my + half + 1); py++) {
      for (let px = Math.floor(mx - half - 1); px <= Math.ceil(mx + half + 1); px++) {
        if (px < 0 || px >= w || py < 0 || py >= w) continue;
        // Distance from pixel to line segment
        const ex = px - mx, ey = py - my;
        const along = ex * (dx / len) + ey * (dy / len);
        const perp = Math.abs(ex * nx + ey * ny);
        if (Math.abs(along) <= len / 2 / steps + 1 && perp <= half + 0.5) {
          const alpha = Math.min(1, half + 0.5 - perp);
          blendPixel(pixels, w, px, py, color, alpha);
        }
      }
    }
  }
}

// Proper Bresenham-style thick line using perpendicular distance
function drawThickLine(pixels, w, x0, y0, x1, y1, strokeW, color) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return;
  const ux = dx / len, uy = dy / len; // unit along
  const nx = -uy, ny = ux;             // unit perp
  const half = strokeW / 2;

  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - half - 1));
  const maxX = Math.min(w - 1, Math.ceil(Math.max(x0, x1) + half + 1));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - half - 1));
  const maxY = Math.min(w - 1, Math.ceil(Math.max(y0, y1) + half + 1));

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const ex = px - x0, ey = py - y0;
      const along = ex * ux + ey * uy;
      const perp = Math.abs(ex * nx + ey * ny);
      // Clamp to segment + round caps
      let distEdge;
      if (along < 0) distEdge = Math.sqrt(along * along + perp * perp);
      else if (along > len) distEdge = Math.sqrt((along - len) ** 2 + perp * perp);
      else distEdge = perp;
      if (distEdge <= half + 0.5) {
        const alpha = Math.min(1, half + 0.5 - distEdge);
        blendPixel(pixels, w, px, py, color, alpha);
      }
    }
  }
}

function blendPixel(pixels, w, x, y, color, alpha) {
  if (x < 0 || x >= w || y < 0 || y >= w) return;
  const i = (y * w + x) * 3;
  pixels[i]     = Math.round(pixels[i]     * (1 - alpha) + color[0] * alpha);
  pixels[i + 1] = Math.round(pixels[i + 1] * (1 - alpha) + color[1] * alpha);
  pixels[i + 2] = Math.round(pixels[i + 2] * (1 - alpha) + color[2] * alpha);
}

// ─── Draw KoCop logo ──────────────────────────────────────────────────────────
function drawLogo(size) {
  const bg = [17, 17, 17];   // #111111
  const fg = [255, 255, 255]; // #FFFFFF

  const pixels = Buffer.alloc(size * size * 3);
  // Fill background
  for (let i = 0; i < pixels.length; i += 3) {
    pixels[i] = bg[0]; pixels[i + 1] = bg[1]; pixels[i + 2] = bg[2];
  }

  // Scale factor (SVG is 64×64)
  const s = size / 64;

  // Corner radius for background rect (rx=14 in SVG)
  const rx = Math.round(14 * s);
  // The SVG rect fills whole canvas; we approximate rounded corners by clearing them
  // (Already bg-filled, so just draw rounded rect on top to mask corners with bg? 
  //  Easier: fill everything bg, then the logo is drawn on top — corners stay bg color.)

  const strokeW = 3 * s;

  // 4 rotor circles at (20,20), (44,20), (20,44), (44,44) r=7
  const centers = [[20, 20], [44, 20], [20, 44], [44, 44]];
  for (const [cx, cy] of centers) {
    drawCircle(pixels, size, cx * s, cy * s, 7 * s, fg, false, strokeW);
  }

  // Cross lines: (25,25)→(39,39) and (39,25)→(25,39)
  drawThickLine(pixels, size, 25 * s, 25 * s, 39 * s, 39 * s, strokeW, fg);
  drawThickLine(pixels, size, 39 * s, 25 * s, 25 * s, 39 * s, strokeW, fg);

  // Center rect: x=26 y=26 w=12 h=12 rx=3 (filled white)
  drawRect(pixels, size, Math.round(26 * s), Math.round(26 * s), Math.round(12 * s), Math.round(12 * s), Math.round(3 * s), fg);

  // Rounded corners of the outer container: draw bg-colored rounded corners
  // to simulate rx=14 on the outer shape
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const inBg =
        (px < rx && py < rx && dist2(px, py, rx, rx) > rx * rx) ||
        (px >= size - rx && py < rx && dist2(px, py, size - rx - 1, rx) > rx * rx) ||
        (px < rx && py >= size - rx && dist2(px, py, rx, size - rx - 1) > rx * rx) ||
        (px >= size - rx && py >= size - rx && dist2(px, py, size - rx - 1, size - rx - 1) > rx * rx);
      if (inBg) {
        const i = (py * size + px) * 3;
        pixels[i] = 0; pixels[i + 1] = 0; pixels[i + 2] = 0;
      }
    }
  }

  return pixels;
}

// ─── Write PNG file ───────────────────────────────────────────────────────────
function writePng(filePath, size) {
  const pixels = drawLogo(size);
  const buf = Buffer.concat([
    PNG_SIG,
    ihdr(size, size),
    idat(pixels, size, size),
    iend(),
  ]);
  import("fs").then(({ writeFileSync }) => writeFileSync(filePath, buf));
  console.log(`✓ ${filePath} (${size}×${size})`);
}

writePng(path.join(OUT_DIR, "pwa-192.png"), 192);
writePng(path.join(OUT_DIR, "pwa-512.png"), 512);
