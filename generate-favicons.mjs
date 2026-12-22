import sharp from 'sharp';
import { readFileSync } from 'fs';

const svg = readFileSync('frontend/public/icon.svg');

// icon-light-32x32.png y icon-dark-32x32.png (32x32)
for (const name of ['icon-light-32x32.png', 'icon-dark-32x32.png']) {
  await sharp(svg, { density: 300 })
    .resize(32, 32)
    .png()
    .toFile(`frontend/public/${name}`);
  console.log(`✅ ${name}`);
}

// apple-icon.png (180x180)
await sharp(svg, { density: 300 })
  .resize(180, 180)
  .png()
  .toFile('frontend/public/apple-icon.png');
console.log('✅ apple-icon.png');
