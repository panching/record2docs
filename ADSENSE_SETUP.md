# Google AdSense 整合指南

本文件說明如何在 Record2Docs Chrome 擴充功能中整合 Google AdSense 廣告。

## 1. 申請 Google AdSense 帳號

### 步驟 1：註冊 AdSense
1. 前往 [Google AdSense](https://www.google.com/adsense)
2. 使用 Google 帳號登入
3. 填寫網站資訊（可填寫 Chrome Web Store 頁面網址）
4. 等待審核（通常需要 1-2 週）

### 步驟 2：審核要求
- ✅ 擴充功能已發布到 Chrome Web Store
- ✅ 有明確的隱私政策
- ✅ 內容原創且有價值
- ✅ 符合 AdSense 政策

## 2. 建立廣告單元

### 步驟 1：登入 AdSense 控制台
1. 前往 [AdSense 控制台](https://www.google.com/adsense)
2. 點擊「廣告」→「依網站」→「新增網站」

### 步驟 2：建立廣告單元
1. 選擇「展示廣告」
2. 選擇廣告尺寸：
   - **推薦**：300x250 (中型矩形)
   - 或：728x90 (橫幅廣告)
   - 或：自適應廣告
3. 複製廣告代碼

## 3. 整合廣告代碼到擴充功能

### 方法 A：使用 AdSense 自動廣告

#### 1. 在 `public/src/sidepanel/index.html` 中加入 AdSense 腳本：

```html
<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Record2Docs</title>

  <!-- Google AdSense -->
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX"
     crossorigin="anonymous"></script>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/sidepanel/index.tsx"></script>

  <!-- 初始化 AdSense -->
  <script>
    (adsbygoogle = window.adsbygoogle || []).push({});
  </script>
</body>
</html>
```

#### 2. 在 `src/sidepanel/SidePanel.tsx` 中替換廣告區塊：

找到這段代碼（約第 728-740 行）：

```tsx
<div id="ad-banner" style={{
  minHeight: '100px',
  background: 'white',
  border: '1px dashed #ddd',
  borderRadius: '4px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#999',
  fontSize: '12px'
}}>
  廣告位置 (300x250)
</div>
```

替換為：

```tsx
{/* Google AdSense 廣告 */}
<ins className="adsbygoogle"
     style={{ display: 'block' }}
     data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
     data-ad-slot="YYYYYYYYYY"
     data-ad-format="auto"
     data-full-width-responsive="true"></ins>
```

**注意**：將 `ca-pub-XXXXXXXXXXXXXXXX` 替換為您的 AdSense 發布商 ID，`YYYYYYYYYY` 替換為廣告單元 ID。

### 方法 B：手動初始化廣告（推薦用於 React）

#### 1. 建立 AdSense 元件

創建 `src/components/AdSense.tsx`：

```tsx
import React, { useEffect } from 'react';

interface AdSenseProps {
  adClient: string;
  adSlot: string;
  adFormat?: string;
  fullWidthResponsive?: boolean;
  style?: React.CSSProperties;
}

export const AdSense: React.FC<AdSenseProps> = ({
  adClient,
  adSlot,
  adFormat = 'auto',
  fullWidthResponsive = true,
  style = { display: 'block' }
}) => {
  useEffect(() => {
    try {
      // 載入 AdSense 腳本
      if (typeof window !== 'undefined' && window.adsbygoogle) {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (error) {
      console.error('AdSense error:', error);
    }
  }, []);

  return (
    <ins
      className="adsbygoogle"
      style={style}
      data-ad-client={adClient}
      data-ad-slot={adSlot}
      data-ad-format={adFormat}
      data-full-width-responsive={fullWidthResponsive.toString()}
    />
  );
};

// TypeScript 聲明
declare global {
  interface Window {
    adsbygoogle: any[];
  }
}
```

#### 2. 在 SidePanel 中使用

在 `src/sidepanel/SidePanel.tsx` 頂部引入：

```tsx
import { AdSense } from '../components/AdSense';
```

替換廣告區塊：

```tsx
<AdSense
  adClient="ca-pub-XXXXXXXXXXXXXXXX"
  adSlot="YYYYYYYYYY"
  style={{ display: 'block', minHeight: '100px' }}
/>
```

## 4. 更新 manifest.json

確保 `manifest.json` 包含必要的權限：

```json
{
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'; script-src-elem 'self' https://pagead2.googlesyndication.com;"
  },
  "host_permissions": [
    "https://pagead2.googlesyndication.com/*",
    "https://googleads.g.doubleclick.net/*",
    "https://tpc.googlesyndication.com/*"
  ]
}
```

**注意**：Chrome Extension Manifest V3 對 CSP 有嚴格限制，AdSense 可能需要調整。

## 5. 測試廣告

### 開發環境測試

1. 建置專案：
```bash
npm run build
```

2. 重新載入擴充功能

3. 開啟 SidePanel，檢查廣告是否顯示

### 常見問題

#### 廣告不顯示
- ✅ 確認 AdSense 帳號已通過審核
- ✅ 檢查廣告代碼是否正確
- ✅ 檢查瀏覽器控制台是否有錯誤
- ✅ 確認 manifest.json 權限設定正確
- ✅ AdSense 可能需要 24-48 小時才會開始投放廣告

#### CSP 錯誤
Chrome Extension Manifest V3 對內容安全政策有嚴格限制。如果遇到 CSP 錯誤：
- 確認已在 manifest.json 中設定正確的 CSP
- 考慮使用 iframe 載入廣告（較不推薦）

## 6. 其他廣告平台

如果 AdSense 整合遇到困難，可以考慮以下替代方案：

### Carbon Ads
- 網址：https://www.carbonads.net/
- 適合：開發者工具
- 特點：高品質廣告、開發者友善

### EthicalAds
- 網址：https://www.ethicalads.io/
- 適合：注重隱私的產品
- 特點：無追蹤、符合 GDPR

### Buy Sell Ads
- 網址：https://www.buysellads.com/
- 適合：技術類產品
- 特點：直接銷售、高 CPM

### 自有廣告
您也可以放置自己的推廣內容：
- 推廣其他產品
- 聯盟行銷連結
- 贊助內容

## 7. 隱私政策更新

使用廣告後，必須更新隱私政策，說明：
- 使用 Google AdSense
- 可能會收集匿名使用數據
- 符合 GDPR 要求

範例文字：
```
本擴充功能使用 Google AdSense 顯示廣告。Google 可能會收集匿名使用數據
以提供相關廣告。我們不會主動收集或儲存您的個人資訊。
詳情請參閱 Google 的隱私政策：https://policies.google.com/privacy
```

## 8. Chrome Web Store 政策

發布到 Chrome Web Store 時，必須：
- ✅ 在商店頁面說明包含廣告
- ✅ 廣告必須明確標示
- ✅ 不能自動點擊廣告
- ✅ 不能注入廣告到其他網站

## 9. 預期收益

### 參考數據
- **每千次展示 (CPM)**：$1-5 USD
- **點擊率 (CTR)**：0.5%-2%
- **每次點擊 (CPC)**：$0.10-$1.00 USD

### 收益計算範例
假設：
- 1000 位活躍用戶
- 每人每天開啟 5 次
- CPM = $2

**每日展示**：1000 用戶 × 5 次 = 5000 次
**每日收益**：(5000 / 1000) × $2 = $10 USD
**每月收益**：$10 × 30 = $300 USD

實際收益會根據用戶地區、廣告類型、點擊率等因素而有很大差異。

## 10. 最佳實踐

### 廣告位置
- ✅ 非錄製時顯示（不干擾主要功能）
- ✅ 清楚標示「廣告」
- ✅ 不阻擋重要功能按鈕

### 用戶體驗
- ✅ 提供「付費移除廣告」選項（未來可加入）
- ✅ 廣告載入失敗時優雅處理
- ✅ 不過度展示廣告

### 合規性
- ✅ 遵守 AdSense 政策
- ✅ 遵守 Chrome Web Store 政策
- ✅ 遵守 GDPR / CCPA 等隱私法規

---

如有問題，請參考：
- [AdSense 說明中心](https://support.google.com/adsense)
- [Chrome Extension 政策](https://developer.chrome.com/docs/webstore/program-policies/)
