// 生成不同尺寸的 PNG 圖示
import sharp from 'sharp';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 使用 SVG 作為源圖示
const iconPath = join(__dirname, 'public/icons/icon.svg');
const iconBuffer = readFileSync(iconPath);

const sizes = [
  { size: 16, name: 'icon16.png' },
  { size: 48, name: 'icon48.png' },
  { size: 128, name: 'icon128.png' }
];

async function generateIcons() {
  console.log('從 SVG 生成擴充功能圖示...\n');

  for (const { size, name } of sizes) {
    try {
      // 直接縮放原圖，保持原始樣子，不做任何處理
      await sharp(iconBuffer)
        .resize(size, size, {
          fit: 'cover',  // 使用 cover 填滿整個尺寸
          position: 'center'
        })
        .png()
        .toFile(join(__dirname, 'public/icons', name));

      console.log(`✓ Generated ${name} (${size}x${size})`);
    } catch (error) {
      console.error(`✗ Failed to generate ${name}:`, error.message);
    }
  }

  console.log('\n圖示生成完成！');
}

generateIcons();
