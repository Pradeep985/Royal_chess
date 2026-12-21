import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const webDir = path.join(root, 'web_deploy');
const vendorDir = path.join(webDir, 'assets', 'vendor');
const backdropsSrc = path.join(root, 'backdrops');
const backdropsDst = path.join(webDir, 'backdrops');

fs.mkdirSync(vendorDir, { recursive: true });
fs.mkdirSync(backdropsDst, { recursive: true });

// 1. Copy local Three.js build for 100% offline 3D rendering
const threeSrc = path.join(root, 'node_modules', 'three', 'build', 'three.min.js');
const threeDst = path.join(vendorDir, 'three.min.js');
if (fs.existsSync(threeSrc)) {
  fs.copyFileSync(threeSrc, threeDst);
  console.log(`Copied Three.js -> ${path.relative(root, threeDst)} (${Math.round(fs.statSync(threeDst).size / 1024)} KB)`);
} else {
  console.warn('Warning: node_modules/three/build/three.min.js not found. Run "npm install" first.');
}

// 2. Ensure backdrop JPEGs are synced into web_deploy/backdrops
if (fs.existsSync(backdropsSrc)) {
  for (const file of fs.readdirSync(backdropsSrc)) {
    if (/\.(jpe?g|png|webp)$/i.test(file)) {
      fs.copyFileSync(path.join(backdropsSrc, file), path.join(backdropsDst, file));
    }
  }
  console.log('Synced backdrops -> web_deploy/backdrops/');
}

// 3. Verify no external CDN references remain in web_deploy/index.html
const indexHtml = fs.readFileSync(path.join(webDir, 'index.html'), 'utf8');
const cdnMatches = indexHtml.match(/https?:\/\/(cdn\.tailwindcss\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)[^"']*/gi);
if (cdnMatches) {
  console.error('ERROR: External CDN references found in web_deploy/index.html:', cdnMatches);
  process.exit(1);
}
console.log('Verified: zero external CDN dependencies in web_deploy/index.html.');
