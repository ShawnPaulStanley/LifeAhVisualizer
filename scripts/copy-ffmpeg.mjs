import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.resolve('node_modules/@ffmpeg/core/dist/esm');
const destDir = path.resolve('public/ffmpeg');
const files = ['ffmpeg-core.js', 'ffmpeg-core.wasm'];

if (fs.existsSync(srcDir)) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const file of files) {
    const src = path.join(srcDir, file);
    const dst = path.join(destDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dst);
    }
  }
}
