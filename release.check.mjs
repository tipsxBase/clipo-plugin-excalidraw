import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyRelease } from 'clipo-plugin-sdk/compare';

test('Excalidraw ships a self-contained page with the original scene identity', () => {
  const id = 'clipo.canvas';
  const result = verifyRelease('dist', id);
  assert.equal(result.assets, 0);
  const page = readFileSync('dist/' + id + '.clipoview', 'utf8');
  const manifest = JSON.parse(page.slice(5, page.indexOf('\n') - 4));
  assert.equal(manifest.version, '1.4.1');
  assert.equal(manifest.name, 'Excalidraw');
  assert.ok(page.includes('data:font/woff2;base64,'));
  assert.ok(!page.includes('./fonts/'));
  assert.ok(page.includes('window.decodeDrawing ??='));
});

test('keeps the original fallback and exposes the updated editor landmark', () => {
  const id = 'clipo.canvas';
  const fallback = verifyRelease('dist/bundled', id);
  assert.notEqual(fallback.sha256, verifyRelease('dist', id).sha256);
  const page = readFileSync('dist/' + id + '.clipoview');
  assert.ok(page.includes("setAttribute('aria-label'"));
  const record = readFileSync('dist/bundled/board.package', 'utf8');
  assert.equal(JSON.parse(record.split('\n')[0].slice(5, -4)).version, '1.4.0');
});

test('both reviewed versions provide a compressed Clipo package', () => {
  for (const dir of ['dist', 'dist/bundled']) {
    const base = dir + '/clipo.canvas';
    const zip = readFileSync(base + '.clpx');
    assert.equal(zip.readUInt32LE(0), 0x04034b50);
    assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
    assert.equal(zip.readUInt16LE(zip.length - 12), 2 + verifyRelease(dir, 'clipo.canvas').assets);
    assert.ok(zip.length < readFileSync(base + '.clipoview').length);
  }
});
