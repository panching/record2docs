// 生成不同尺寸的 PNG 圖示
import sharp from 'sharp';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 使用 icon.png 作為源圖示
const iconPath = join(__dirname, 'icon.png');
const iconBuffer = readFileSync(iconPath);

const sizes = [
  { size: 16, name: 'icon16.png' },
  { size: 48, name: 'icon48.png' },
  { size: 128, name: 'icon128.png' }
];

async function generateIcons() {
  console.log('從 icon.png 生成擴充功能圖示...\n');

  for (const { size, name } of sizes) {
    try {
      // 讀取圖片並確保有 alpha 通道
      const image = sharp(iconBuffer);
      const metadata = await image.metadata();

      // 如果原圖沒有 alpha 通道，需要特殊處理
      let processedImage = image;

      if (!metadata.hasAlpha) {
        console.log(`  原圖沒有透明通道，將白色背景轉為透明...`);
        // 將白色背景轉為透明（使用 removeAlpha 的反向操作）
        // 這裡我們創建一個遮罩，將白色和淺色部分變透明
        processedImage = image
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true })
          .then(({ data, info }) => {
            // 手動處理像素，將白色背景變透明
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];

              // 如果是白色或接近白色（RGB 都大於 240），設為透明
              if (r > 240 && g > 240 && b > 240) {
                data[i + 3] = 0; // alpha = 0 (完全透明)
              } else {
                data[i + 3] = 255; // alpha = 255 (不透明)
              }
            }

            return sharp(data, {
              raw: {
                width: info.width,
                height: info.height,
                channels: 4
              }
            });
          });

        processedImage = await processedImage;
      }

      await processedImage
        .resize(size, size, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 } // 透明背景
        })
        .png()
        .toFile(join(__dirname, 'public/icons', name));

      console.log(`  ✓ Generated ${name} (${size}x${size})`);
    } catch (error) {
      console.error(`  ✗ Failed to generate ${name}:`, error.message);
    }
  }

  console.log('\n圖示生成完成！');
}

generateIcons();
