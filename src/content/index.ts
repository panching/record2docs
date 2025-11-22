// Content Script - 注入到 Google Meet 和 YouTube 頁面
console.log('Record2Docs Content Script 已載入');

// 檢測當前頁面類型
const currentUrl = window.location.href;
let pageType: 'google-meet' | 'youtube' | 'unknown' = 'unknown';

if (currentUrl.includes('meet.google.com')) {
  pageType = 'google-meet';
  console.log('偵測到 Google Meet 頁面');
} else if (currentUrl.includes('youtube.com')) {
  pageType = 'youtube';
  console.log('偵測到 YouTube 頁面');
}

// 監聽來自 background 的訊息
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  console.log('Content Script 收到訊息:', message);

  switch (message.type) {
    case 'GET_PAGE_INFO':
      sendResponse({
        pageType,
        url: window.location.href,
        title: document.title
      });
      break;

    default:
      sendResponse({ success: false });
  }

  return true;
});

// Google Meet 特定功能
if (pageType === 'google-meet') {
  // TODO: 實作 Google Meet 音訊擷取
  console.log('Google Meet 功能準備中...');
}

// YouTube 特定功能
if (pageType === 'youtube') {
  // TODO: 實作 YouTube 影片資訊擷取
  console.log('YouTube 功能準備中...');
}
