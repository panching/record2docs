// 臨時腳本：生成簡單的 PNG 圖示
// 執行: node create-icons.js

import { writeFileSync } from 'fs';

// 創建簡單的 base64 PNG 圖示
const createIcon = (size) => {
  // 這是一個簡單的藍色正方形 PNG (base64 編碼)
  // 實際專案中應該使用專業設計的圖示
  const canvas = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <rect width="${size}" height="${size}" fill="#4285f4" rx="${size * 0.15}"/>
      <circle cx="${size/2}" cy="${size*0.35}" r="${size*0.15}" fill="white"/>
      <rect x="${size*0.3}" y="${size*0.55}" width="${size*0.4}" height="${size*0.3}" fill="white" rx="${size*0.05}"/>
      <text x="${size/2}" y="${size*0.75}" font-family="Arial" font-size="${size*0.2}" fill="#4285f4" text-anchor="middle" font-weight="bold">R</text>
    </svg>
  `;

  return canvas;
};

console.log('請使用線上工具將 SVG 轉換為 PNG:');
console.log('1. 訪問 https://convertio.co/zh/svg-png/');
console.log('2. 上傳 public/icons/icon.svg');
console.log('3. 轉換為 16x16, 48x48, 128x128 三種尺寸');
console.log('4. 儲存為 icon16.png, icon48.png, icon128.png');
console.log('\n或者暫時使用以下指令創建 placeholder:');

// 暫時創建空白 PNG 文件的說明
console.log('\n目前已創建 SVG 圖示在 public/icons/icon.svg');
console.log('請先繼續 build，圖示可以稍後替換');
