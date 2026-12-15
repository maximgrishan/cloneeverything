import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve('assets/icons');
const SIZES = [16, 32, 48, 128];

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, idx, r, g, b, a) {
  const srcA = a / 255;
  const dstA = buf[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) {
    buf[idx] = 0;
    buf[idx + 1] = 0;
    buf[idx + 2] = 0;
    buf[idx + 3] = 0;
    return;
  }
  buf[idx] = Math.round((r * srcA + buf[idx] * dstA * (1 - srcA)) / outA);
  buf[idx + 1] = Math.round((g * srcA + buf[idx + 1] * dstA * (1 - srcA)) / outA);
  buf[idx + 2] = Math.round((b * srcA + buf[idx + 2] * dstA * (1 - srcA)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function roundedRectCoverage(px, py, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  const cx = Math.max(x + r, Math.min(px, x + w - r));
  const cy = Math.max(y + r, Math.min(py, y + h - r));
  if (px >= x + r && px <= x + w - r && py >= y && py <= y + h) return 1;
  if (py >= y + r && py <= y + h - r && px >= x && px <= x + w) return 1;
  const dist = Math.hypot(px - cx, py - cy);
  return Math.max(0, Math.min(1, r + 0.5 - dist));
}

function drawRoundedRect(buf, size, x, y, w, h, radius, color) {
  const [r, g, b, a = 255] = color;
  const x0 = Math.max(0, Math.floor(x - 1));
  const x1 = Math.min(size - 1, Math.ceil(x + w + 1));
  const y0 = Math.max(0, Math.floor(y - 1));
  const y1 = Math.min(size - 1, Math.ceil(y + h + 1));
  for (let py = y0; py <= y1; py += 1) {
    for (let px = x0; px <= x1; px += 1) {
      const cov = roundedRectCoverage(px + 0.5, py + 0.5, x, y, w, h, radius);
      if (cov > 0) {
        blendPixel(buf, (py * size + px) * 4, r, g, b, Math.round(a * cov));
      }
    }
  }
}

function drawRoundedStroke(buf, size, x, y, w, h, radius, thickness, color) {
  const [r, g, b, a = 255] = color;
  const x0 = Math.max(0, Math.floor(x - 1));
  const x1 = Math.min(size - 1, Math.ceil(x + w + 1));
  const y0 = Math.max(0, Math.floor(y - 1));
  const y1 = Math.min(size - 1, Math.ceil(y + h + 1));
  for (let py = y0; py <= y1; py += 1) {
    for (let px = x0; px <= x1; px += 1) {
      const outer = roundedRectCoverage(px + 0.5, py + 0.5, x, y, w, h, radius);
      const inner = roundedRectCoverage(
        px + 0.5,
        py + 0.5,
        x + thickness,
        y + thickness,
        Math.max(0, w - thickness * 2),
        Math.max(0, h - thickness * 2),
        Math.max(0, radius - thickness),
      );
      const cov = Math.max(0, outer - inner);
      if (cov > 0) {
        blendPixel(buf, (py * size + px) * 4, r, g, b, Math.round(a * cov));
      }
    }
  }
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4, 0);
  const s = size;
  const pad = s * 0.04;
  const bgRadius = s * 0.24;

  // Minimal flat monochrome dark charcoal container (#18181b)
  drawRoundedRect(rgba, s, pad, pad, s - pad * 2, s - pad * 2, bgRadius, [24, 24, 27, 255]);

  // Clean overlapping minimal clone squares in pure white
  const sq = s * 0.42;
  const r = Math.max(1.5, s * 0.09);
  const stroke = Math.max(1.3, s * 0.075);

  // Back outline square (muted white)
  drawRoundedStroke(rgba, s, s * 0.21, s * 0.21, sq, sq, r, stroke, [255, 255, 255, 130]);

  // Front solid crisp white square
  drawRoundedRect(rgba, s, s * 0.38, s * 0.38, sq, sq, r, [255, 255, 255, 255]);

  return encodePng(s, s, rgba);
}

const SVG_FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect x="2" y="2" width="60" height="60" rx="15" fill="#18181B"/>
  <rect x="14" y="14" width="26" height="26" rx="6" stroke="#FFFFFF" stroke-opacity="0.52" stroke-width="4.5"/>
  <rect x="24" y="24" width="26" height="26" rx="6" fill="#FFFFFF"/>
</svg>
`;

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) {
  const png = renderIcon(size);
  const outPath = path.join(OUT_DIR, `icon-${size}.png`);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
fs.writeFileSync(path.join(OUT_DIR, 'favicon.svg'), SVG_FAVICON, 'utf8');
console.log(`Generated ${path.join(OUT_DIR, 'favicon.svg')}`);
