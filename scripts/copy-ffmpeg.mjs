import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.resolve('node_modules/@ffmpeg/core/dist/esm');
const destDir = path.resolve('public/ffmpeg');
const files = ['ffmpeg-core.js', 'ffmpeg-core.wasm'];

if (!fs.existsSync(srcDir)) {
  console.warn('[copy-ffmpeg] @ffmpeg/core not found in node_modules; skipping copy.');
  process.exit(0);
}

fs.mkdirSync(destDir, { recursive: true });
for (const file of files) {
  const src = path.join(srcDir, file);
  const dst = path.join(destDir, file);
  if (!fs.existsSync(src)) continue;
  const srcSize = fs.statSync(src).size;
  if (fs.existsSync(dst) && fs.statSync(dst).size === srcSize) {
    continue;
  }
  fs.copyFileSync(src, dst);
}
