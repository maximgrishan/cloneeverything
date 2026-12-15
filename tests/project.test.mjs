import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve('.');

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(buf.subarray(0, 8).equals(sig), `Invalid PNG signature: ${filePath}`);
  const chunkType = buf.subarray(12, 16).toString('ascii');
  assert.equal(chunkType, 'IHDR', `Expected IHDR chunk in ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test('manifest.json is valid MV3 and all referenced files exist', () => {
  const manifestPath = path.join(ROOT, 'manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.permissions.includes('sidePanel'));
  assert.ok(manifest.permissions.includes('scripting'));
  assert.ok(manifest.permissions.includes('activeTab'));
  assert.ok(manifest.permissions.includes('storage'));

  assert.ok(fs.existsSync(path.join(ROOT, manifest.background.service_worker)));
  assert.ok(fs.existsSync(path.join(ROOT, manifest.side_panel.default_path)));
  assert.ok(fs.existsSync(path.join(ROOT, 'studio.html')));

  for (const [sizeStr, relPath] of Object.entries(manifest.icons)) {
    const abs = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(abs), `Missing icon ${relPath}`);
    const dims = readPngDimensions(abs);
    const expected = Number(sizeStr);
    assert.equal(dims.width, expected);
    assert.equal(dims.height, expected);
  }
});

test('all JavaScript files pass node --check syntax verification', () => {
  const jsFiles = [
    'scripts/generate-icons.mjs',
    'src/shared/db.js',
    'src/shared/fonts.js',
    'src/cloner/extractor.js',
    'src/content/modal.js',
    'src/content/picker.js',
    'src/background/service-worker.js',
    'src/ui/icons.js',
    'src/ui/syntax.js',
    'src/ui/app.js',
  ];

  for (const rel of jsFiles) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing JS file: ${rel}`);
    execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe' });
  }
});

test('content scripts do not contain ES module import/export syntax at top level', () => {
  for (const rel of ['src/cloner/extractor.js', 'src/content/modal.js', 'src/content/picker.js']) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!/^\s*export\s+/m.test(content), `${rel} must not use ES export syntax`);
    assert.ok(!/^\s*import\s+.*from\s+/m.test(content), `${rel} must not use ES import syntax`);
  }
});
