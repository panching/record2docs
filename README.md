# Record2Docs

將 Google Meet 會議和 YouTube 影片轉換為繁體中文逐字稿並儲存至 Notion 的 Chrome 擴充功能。

## 功能特點

- ✅ Google Meet 會議即時轉錄
- ✅ YouTube 影片音訊轉錄
- ✅ 繁體中文輸出
- ✅ 自動生成會議重點摘要
- ✅ 一鍵儲存至 Notion

## 安裝方式

### 1. 下載專案
```bash
git clone <repository-url>
cd record2docs
```

### 2. 安裝依賴並建置
```bash
npm install
npm run build
```

### 3. 載入 Chrome 擴充功能

1. 開啟 Chrome 瀏覽器
2. 進入擴充功能管理頁面：`chrome://extensions/`
3. 開啟右上角的「開發人員模式」
4. 點擊「載入未封裝項目」
5. 選擇 `dist` 資料夾
6. 完成！擴充功能已載入

## 使用說明

### 初次設定

1. 點擊擴充功能圖示，選擇「設定」
2. 輸入 OpenAI API Key
   - 前往 [platform.openai.com/api-keys](https://platform.openai.com/api-keys) 建立
3. 輸入 Notion API Key
   - 前往 [notion.so/my-integrations](https://www.notion.so/my-integrations) 建立 Integration
4. （選填）輸入 Notion Database ID
5. 點擊「儲存設定」

### Google Meet 會議記錄

1. 進入 Google Meet 會議頁面
2. 點擊瀏覽器右上角的擴充功能圖示
3. 側邊欄會自動開啟
4. 點擊「開始記錄」開始錄製
5. 即時逐字稿會顯示在側邊欄中
6. 會議結束後點擊「儲存至 Notion」
7. 完成！逐字稿和摘要已儲存至 Notion

### YouTube 影片轉錄

1. 點擊擴充功能圖示
2. 在彈出視窗中輸入 YouTube 影片連結
3. 點擊「開始轉錄」
4. 等待轉錄完成
5. 完成！逐字稿和摘要已自動儲存至 Notion

## 開發說明

### 專案結構

```
record2docs/
├── public/
│   ├── icons/              # 擴充功能圖示
│   └── manifest.json       # Chrome Extension 配置
├── src/
│   ├── background/         # Background Service Worker
│   ├── content/            # Content Scripts
│   ├── sidepanel/          # 側邊欄頁面
│   ├── popup/              # 彈出視窗
│   ├── options/            # 設定頁面
│   ├── services/           # 服務層（API 整合）
│   ├── utils/              # 工具函式
│   ├── types/              # TypeScript 類型定義
│   └── components/         # 共用元件
├── dist/                   # 建置輸出（載入此資料夾）
└── README.md
```

### 可用指令

```bash
# 開發模式（自動重新建置）
npm run dev

# 生產模式建置
npm run build
```

### 開發流程

1. 修改程式碼
2. 執行 `npm run build`
3. 在 Chrome 擴充功能頁面點擊「重新載入」圖示
4. 測試功能

## 技術棧

- **框架**: React + TypeScript
- **建置工具**: Vite
- **API 整合**:
  - OpenAI Whisper API (語音轉文字)
  - OpenAI GPT API (摘要生成)
  - Notion API (建立頁面)
  - YouTube Data API (影片資訊)
- **Chrome Extension**: Manifest V3

## 費用說明

### OpenAI API
- Whisper API: $0.006 / 分鐘
- GPT-4 摘要: 約 $0.03 / 1K tokens

範例：一小時會議約 $0.36 - $0.50 USD

### Notion API
- 免費使用

## 目前開發進度

✅ **Phase 1: 基礎架構** (已完成)
- [x] 專案初始化
- [x] Chrome Extension 基本架構
- [x] React + TypeScript + Vite 配置
- [x] Manifest V3 配置
- [x] 基礎 UI 頁面（Popup, Options, SidePanel）

⏳ **Phase 2: 設定頁面與本地儲存** (進行中)
- [ ] chrome.storage API 封裝
- [ ] Zustand 狀態管理
- [ ] API Key 驗證
- [ ] Notion Database 選擇

🔜 **Phase 3-8: 功能開發** (規劃中)
- 詳見 `DEVELOPMENT_TASKS.md`

## 注意事項

1. **圖示**: 目前使用 placeholder 圖示，可以自行替換 `public/icons/` 下的圖示檔案
2. **API Keys**: 請妥善保管您的 API Keys，不要分享給他人
3. **隱私**: 所有音訊處理都透過 OpenAI API，不會儲存在本機或其他伺服器

## 授權

MIT License

## 聯絡方式

如有問題或建議，歡迎開 Issue 討論。

---

**版本**: v1.0.0
**最後更新**: 2025-01-14
