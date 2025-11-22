import React, { useState, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { hasApiKeys } from '../services/storage';

const Popup: React.FC = () => {
  const { loadSettings } = useStore();
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasKeys, setHasKeys] = useState(false);
  const [isCheckingKeys, setIsCheckingKeys] = useState(true);

  useEffect(() => {
    // 載入設定並檢查 API Keys
    const init = async () => {
      await loadSettings();
      const keysExist = await hasApiKeys();
      setHasKeys(keysExist);
      setIsCheckingKeys(false);
    };
    init();
  }, [loadSettings]);

  const handleYoutubeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!hasKeys) {
      alert('請先在設定頁面輸入 API Keys');
      openOptions();
      return;
    }

    if (!youtubeUrl.trim()) {
      alert('請輸入 YouTube 影片連結');
      return;
    }

    // 簡單驗證 YouTube URL
    if (!youtubeUrl.includes('youtube.com') && !youtubeUrl.includes('youtu.be')) {
      alert('請輸入有效的 YouTube 連結');
      return;
    }

    setIsProcessing(true);

    // TODO: 實作 YouTube 轉錄功能
    console.log('開始處理 YouTube 影片:', youtubeUrl);

    setTimeout(() => {
      setIsProcessing(false);
      alert('YouTube 轉錄功能開發中...\n\n下一階段將實作此功能');
    }, 1000);
  };

  const openOptions = () => {
    chrome.runtime.openOptionsPage();
  };

  if (isCheckingKeys) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <p style={{ color: '#666' }}>載入中...</p>
      </div>
    );
  }

  return (
    <div style={{ width: '350px', padding: '20px' }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '20px',
        borderBottom: '2px solid #f0f0f0',
        paddingBottom: '15px'
      }}>
        <h2 style={{ margin: 0, fontSize: '18px', color: '#333' }}>Record2Docs</h2>
        <button
          onClick={openOptions}
          style={{
            padding: '6px 12px',
            background: '#f5f5f5',
            border: '1px solid #ddd',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px'
          }}
        >
          設定
        </button>
      </div>

      {/* API Keys 狀態提示 */}
      {!hasKeys && (
        <div style={{
          marginBottom: '20px',
          padding: '12px',
          background: '#fff3cd',
          borderLeft: '3px solid #ffc107',
          borderRadius: '4px'
        }}>
          <p style={{
            margin: 0,
            fontSize: '13px',
            color: '#856404',
            marginBottom: '8px'
          }}>
            ⚠️ 尚未設定 API Keys
          </p>
          <button
            onClick={openOptions}
            style={{
              padding: '6px 12px',
              background: '#ffc107',
              color: '#000',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: '500'
            }}
          >
            前往設定
          </button>
        </div>
      )}

      {/* YouTube 轉錄區塊 */}
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '14px', color: '#666', marginBottom: '10px' }}>
          YouTube 影片轉錄
        </h3>
        <form onSubmit={handleYoutubeSubmit}>
          <input
            type="text"
            placeholder="輸入 YouTube 影片連結"
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            disabled={isProcessing}
            style={{
              width: '100%',
              padding: '10px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontSize: '13px',
              marginBottom: '10px',
              boxSizing: 'border-box'
            }}
          />
          <button
            type="submit"
            disabled={isProcessing || !hasKeys}
            style={{
              width: '100%',
              padding: '10px',
              background: (isProcessing || !hasKeys) ? '#ccc' : '#4285f4',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: (isProcessing || !hasKeys) ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            {isProcessing ? '處理中...' : '開始轉錄'}
          </button>
        </form>
      </div>

      {/* Google Meet 說明 */}
      <div style={{
        padding: '15px',
        background: '#f9f9f9',
        borderRadius: '6px',
        fontSize: '12px',
        color: '#666'
      }}>
        <p style={{ margin: '0 0 8px 0' }}>
          <strong>Google Meet 會議轉錄：</strong>
        </p>
        <p style={{ margin: 0 }}>
          在 Google Meet 會議頁面點擊右上角圖示，開啟側邊欄開始記錄。
        </p>
      </div>

      {/* 狀態指示 */}
      <div style={{
        marginTop: '15px',
        padding: '10px',
        background: hasKeys ? '#d4edda' : '#f8d7da',
        borderLeft: `3px solid ${hasKeys ? '#28a745' : '#dc3545'}`,
        borderRadius: '4px',
        fontSize: '11px',
        color: hasKeys ? '#155724' : '#721c24'
      }}>
        {hasKeys ? '✓ API Keys 已設定' : '✗ 請先設定 API Keys'}
      </div>
    </div>
  );
};

export default Popup;
