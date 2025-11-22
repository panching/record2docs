# Chrome Web Store 發布檢查清單

## ✅ 已完成

- [x] 擴充功能開發完成
- [x] 功能測試通過
- [x] 圖示已準備 (icon16.png, icon48.png, icon128.png)
- [x] manifest.json 配置正確
- [x] 打包完成 (record2docs.zip - 573KB)

---

## 📋 待辦事項

### 1. 註冊 Chrome Web Store 開發者帳號（5 分鐘）

**費用**：$5 USD（一次性，終身有效）

**步驟**：
1. 前往：https://chrome.google.com/webstore/devconsole
2. 使用 Google 帳號登入
3. 閱讀並同意開發者協議
4. 支付 $5 USD 註冊費
5. 填寫開發者資訊（名稱、Email）

**完成後打勾**：[ ]

---

### 2. 準備隱私政策頁面（10 分鐘）

Chrome Web Store 要求提供隱私政策 URL。

#### 選項 A：GitHub Pages（推薦，免費）

1. **提交隱私政策到 GitHub**
   ```bash
   git add PRIVACY_POLICY.md
   git commit -m "Add privacy policy"
   git push
   ```

2. **啟用 GitHub Pages**
   - 前往 GitHub repo → Settings → Pages
   - Source 選擇 "main" branch
   - 點擊 Save
   - 等待 1-2 分鐘部署完成
   - 會得到 URL：`https://你的用戶名.github.io/record2docs/PRIVACY_POLICY.html`

3. **轉換 Markdown 為 HTML**

   如果 GitHub Pages 不自動渲染，創建一個簡單的 HTML 版本：
   ```bash
   # 在 repo 根目錄創建 privacy-policy.html
   ```

#### 選項 B：Google Sites（更簡單，5 分鐘）

1. 前往：https://sites.google.com
2. 點擊「建立」→「空白網站」
3. 網站名稱：Record2Docs Privacy Policy
4. 複製 `PRIVACY_POLICY.md` 的內容並貼上
5. 點擊右上角「發布」
6. 取得網址（例如：`https://sites.google.com/view/record2docs-privacy`）

**隱私政策 URL**：____________________

**完成後打勾**：[ ]

---

### 3. 準備截圖（30-60 分鐘）

需要 **1-5 張**截圖（1280x800 或 640x400 像素）

#### 建議截圖內容：

1. **主介面**（必須）
   - 打開 SidePanel
   - 顯示「錄製」分頁
   - 截圖整個介面

2. **即時轉錄**（推薦）
   - 顯示正在錄製
   - 顯示分段轉錄結果
   - 展示即時功能

3. **摘要結果**（推薦）
   - 顯示生成的摘要
   - 包含大綱、重點、行動項目

4. **設定頁面**（可選）
   - 展示 API Key 設定（記得隱藏實際的 Key！）
   - 顯示 Slack/Notion 整合選項

5. **Slack/Notion 整合**（可選）
   - 展示發送到 Slack 或 Notion 的功能

#### 截圖工具：
- macOS：Cmd + Shift + 4（自訂區域截圖）
- 調整尺寸：https://www.iloveimg.com/resize-image

#### 注意事項：
- ❌ 不要包含真實的 API Keys
- ❌ 不要包含個人資料
- ✅ 使用乾淨的測試數據
- ✅ 確保介面清楚易讀

**截圖儲存位置**：
```
/Users/chingpan/Downloads/yt2text/record2docs/screenshots/
  - screenshot1.png (主介面)
  - screenshot2.png (即時轉錄)
  - screenshot3.png (摘要結果)
  - ...
```

**完成後打勾**：[ ]

---

### 4. 上傳到 Chrome Web Store（15 分鐘）

#### 4.1 登入開發者控制台
https://chrome.google.com/webstore/devconsole

#### 4.2 新增項目
1. 點擊「新增項目」
2. 上傳 `record2docs.zip`
3. 等待上傳完成（約 10-30 秒）

#### 4.3 填寫商店資訊

**產品詳細資料**：

1. **擴充功能名稱**（必填）
   ```
   Record2Docs
   ```

2. **簡短說明**（必填，132 字元以內）
   ```
   將網頁音訊（會議、影片、音樂、直播等）即時轉錄為繁體中文逐字稿並儲存至 Notion
   ```

3. **詳細說明**（必填）
   ```
   複製貼上 CHROME_STORE_LISTING.md 中的「詳細說明」部分
   ```

4. **分類**
   - 主要：生產力工具 (Productivity)

5. **語言**
   - 繁體中文（台灣）

**圖形資源**：

1. **小圖示** - 已準備 ✓
   - 128x128: `dist/icons/icon128.png`

2. **截圖**（必填，至少 1 張）
   - 上傳您準備的截圖

3. **宣傳圖片**（可選，但推薦）
   - 440x280（小型）
   - 可以暫時跳過，之後再補

**隱私權實務**：

1. **單一用途**
   ```
   Record2Docs 的單一用途是將網頁音訊內容轉錄為文字，並提供摘要和儲存功能。
   ```

2. **權限說明**

   複製貼上 `CHROME_STORE_LISTING.md` 中的「權限說明」部分

3. **隱私政策 URL**（必填）
   ```
   填入您在步驟 2 準備的 URL
   ```

4. **資料使用聲明**
   - ✓ 不會收集用戶資料
   - ✓ 不會販售給第三方
   - ✓ 不會用於與核心功能無關的用途

**發布選項**：

1. **發布對象**
   - 選擇「公開」

2. **地區**
   - 選擇「所有地區」（或特定地區）

#### 4.4 提交審核
1. 檢查所有必填欄位
2. 點擊「提交審核」
3. 等待 1-3 天審核

**完成後打勾**：[ ]

---

### 5. 等待審核（1-3 天）

Chrome 會審核您的擴充功能：
- 檢查是否符合政策
- 檢查是否有惡意代碼
- 檢查功能是否正常

**審核狀態**：
- 🟡 待審核
- 🟢 已通過
- 🔴 需要修改

**完成後打勾**：[ ]

---

### 6. 審核通過後

#### 6.1 取得 Web Store URL
```
https://chrome.google.com/webstore/detail/[你的擴充功能ID]
```

#### 6.2 申請 Google AdSense
1. 前往：https://www.google.com/adsense
2. 點擊「開始使用」
3. 填寫網站 URL（使用上面的 Web Store URL）
4. 填寫付款資訊
5. 提交申請
6. 等待 1-2 週審核

**AdSense 申請狀態**：
- 🟡 待審核
- 🟢 已通過
- 🔴 需要修改

**完成後打勾**：[ ]

---

## 📝 快速指令參考

### 重新打包（修改後）
```bash
cd /Users/chingpan/Downloads/yt2text/record2docs
npm run build
cd dist
zip -r ../record2docs.zip .
cd ..
```

### 檢查打包內容
```bash
unzip -l record2docs.zip
```

### 本地測試
1. 前往 `chrome://extensions/`
2. 開啟「開發人員模式」
3. 點擊「載入未封裝項目」
4. 選擇 `dist` 資料夾

---

## 🆘 常見問題

### Q: 審核被拒絕怎麼辦？
A: 查看拒絕原因，修改後重新提交。常見原因：
- 權限說明不清楚
- 截圖不符合要求
- 隱私政策不完整

### Q: 可以先不發布嗎？
A: 可以，但 AdSense 需要一個公開的網站/應用才能申請。

### Q: 發布後還能修改嗎？
A: 可以！隨時可以上傳新版本，但需要重新審核。

### Q: 需要付費嗎？
A: 只需一次性支付 $5 USD 註冊開發者帳號。

---

## ✨ 下一步

完成發布後：
1. 分享擴充功能給朋友測試
2. 收集用戶回饋
3. 等待 AdSense 審核通過
4. 整合廣告代碼
5. 持續優化功能

**祝發布順利！** 🚀
