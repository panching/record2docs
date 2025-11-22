# Record2Docs

將網頁音訊（會議、影片、音樂、直播等）即時轉錄為繁體中文逐字稿並儲存至 Notion 的 Chrome 擴充功能。

## 功能特點

### 核心功能
- ✅ **即時錄製與轉錄**：錄製任何分頁的音訊，每 1 分鐘自動分段轉錄
- ✅ **廣泛支援**：Google Meet、Zoom、YouTube、Spotify、Netflix、Podcast、直播等任何有音訊的網頁
- ✅ **繁體中文輸出**：自動轉換為台灣繁體中文
- ✅ **智慧摘要**：自動生成會議大綱、關鍵重點、行動項目
- ✅ **Notion 整合**：一鍵儲存至 Notion 資料庫

### 進階功能
- ✅ **Slack 整合**：支援將轉錄結果發送到 Slack 頻道（Webhook / Bot Token）
- ✅ **多語言翻譯**：支援英文、繁中、日文、韓文互相翻譯
- ✅ **雙語模式**：同時顯示原文和翻譯
- ✅ **成本估算**：即時顯示 API 使用成本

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

#### 必要設定

1. 點擊擴充功能圖示，切換到「⚙️ 設定」分頁
2. **OpenAI API Key**（必填）
   - 前往 [platform.openai.com/api-keys](https://platform.openai.com/api-keys) 建立
   - 用於 Whisper 轉錄和 GPT 摘要生成
3. 點擊「💾 儲存 API Key」

#### 選填設定

4. **Notion 整合**
   - 前往 [notion.so/my-integrations](https://www.notion.so/my-integrations) 建立 Integration
   - 輸入 Notion API Key 和 Database ID
   - 點擊「🔄 重新載入資料庫」選擇目標資料庫

5. **Slack 整合**
   - **Webhook 方式**：輸入 Slack Webhook URL
   - **Bot Token 方式**：輸入 Bot Token 和頻道 ID
   - 點擊「🧪 測試連接」驗證設定

6. **翻譯設定**
   - 啟用翻譯功能
   - 選擇原始語言和目標語言
   - 可選擇雙語模式（同時顯示原文和翻譯）

### 錄製音訊內容

本擴充功能支援錄製**任何分頁的音訊**，包括但不限於：
- 📞 **線上會議**：Google Meet、Zoom、Microsoft Teams、Webex
- 🎬 **影片平台**：YouTube、Netflix、Disney+、Vimeo
- 🎵 **音樂串流**：Spotify、Apple Music、YouTube Music
- 🎙️ **Podcast**：各種 Podcast 平台
- 🔴 **直播**：Twitch、YouTube Live、Facebook Live
- 🌐 **任何網頁**：只要有音訊播放就可以錄製

#### 使用步驟

1. 開啟要錄製的分頁（例如：Google Meet 會議、YouTube 影片、Spotify 音樂）
2. 點擊瀏覽器右上角的擴充功能圖示
3. 側邊欄會自動開啟
4. 點擊「🎙️ 開始記錄」
5. 在彈出的分頁選擇對話框中：
   - 選擇「目前的分頁」或要錄製的特定分頁
   - **重要**：勾選「分享音訊」
6. **即時轉錄**：音訊每 1 分鐘自動分段並轉錄，即時顯示在側邊欄
7. 可使用 ⏸️ 暫停 / ▶️ 繼續 / ⏹️ 停止 控制錄製
8. 錄製結束後點擊「📝 生成完整摘要」
9. 查看摘要後可選擇：
   - 「💾 儲存至 Notion」：儲存到 Notion 資料庫
   - 「💬 發送至 Slack」：發送到 Slack 頻道
10. 完成！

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

- **框架**: React 18 + TypeScript 5
- **建置工具**: Vite 5
- **UI 元件**:
  - lucide-react (圖示庫)
  - 自訂響應式設計
- **API 整合**:
  - OpenAI Whisper API (語音轉文字)
  - OpenAI GPT-4 API (摘要生成、翻譯)
  - Notion API (建立頁面)
  - Slack API (Webhook / Bot Token)
- **音訊處理**:
  - MediaRecorder API
  - TabCapture API
  - WebM 格式自動分段
- **狀態管理**: Zustand
- **繁簡轉換**: OpenCC.js
- **Chrome Extension**: Manifest V3

## 費用說明

### OpenAI API
- **Whisper API**: $0.006 / 分鐘
- **GPT-4 摘要**: 約 $0.03 / 1K tokens
- **翻譯** (如啟用): 額外 $0.02-0.05 / 1K tokens

**範例成本**：
- 30 分鐘會議（無翻譯）：約 $0.20 - $0.30 USD
- 1 小時會議（含翻譯）：約 $0.50 - $0.80 USD

擴充功能會即時顯示預估成本。

### 其他 API
- **Notion API**: 免費使用
- **Slack API**: 免費使用

## 開發進度

✅ **已完成功能**

- [x] Chrome Extension 基礎架構 (Manifest V3)
- [x] React + TypeScript + Vite 配置
- [x] 即時音訊錄製與自動分段 (1 分鐘 / 段)
- [x] OpenAI Whisper API 整合與即時轉錄
- [x] GPT-4 摘要生成 (大綱、重點、行動項目)
- [x] Notion API 整合
- [x] Slack 整合 (Webhook + Bot Token)
- [x] 多語言翻譯 (en, zh-TW, ja, ko)
- [x] 雙語模式
- [x] 繁簡轉換 (OpenCC)
- [x] chrome.storage 本地儲存
- [x] API Key 驗證與管理
- [x] UI/UX 優化 (lucide-react 圖示)
- [x] 成本估算顯示

## 注意事項

1. **API Keys 安全**
   - 請妥善保管您的 API Keys，不要分享給他人
   - API Keys 儲存在本機 chrome.storage 中，不會上傳到任何伺服器

2. **隱私保護**
   - 音訊錄製僅在分頁中進行，不會儲存到磁碟
   - 轉錄透過 OpenAI API 處理，處理完即刪除
   - 不會在本機或其他伺服器儲存音訊檔案

3. **分頁音訊分享**
   - 錄製時務必勾選「分享音訊」選項
   - 選擇正確的分頁（會議、影片、音樂等）
   - 如果沒有音訊播放，錄製將無法正常運作

4. **圖示自訂**
   - 使用 `generate-icons.js` 從 `favicon.ico` 生成圖示
   - 執行 `node generate-icons.js` 重新生成

## 授權

MIT License

## 聯絡方式

如有問題或建議，歡迎開 Issue 討論。

## 更新日誌

### v1.0.0 (2025-01-22)
- ✨ 首次發布
- ✅ 即時錄製與每分鐘自動轉錄
- ✅ 支援任何有音訊的網頁（會議、影片、音樂、直播等）
- ✅ Slack 整合 (Webhook + Bot Token)
- ✅ 多語言翻譯與雙語模式
- ✅ Notion 資料庫整合
- ✅ UI/UX 優化 (lucide-react 圖示)
- ✅ 廣告整合支援 (AdSense)

---

**版本**: v1.0.0
**最後更新**: 2025-01-22
