import React, { useState, useEffect } from 'react';
import { useStore } from '../store/useStore';
import {
  validateOpenAIKey,
  validateNotionKey
} from '../services/storage';
import { verifyOpenAIKey, verifyNotionKey } from '../services/apiValidator';
import { notionService, type NotionDatabase } from '../services/notion';

const Options: React.FC = () => {
  const { settings, loadSettings, updateSettings } = useStore();
  const [openaiApiKey, setOpenaiApiKey] = useState('');
  const [notionApiKey, setNotionApiKey] = useState('');
  const [notionDatabaseId, setNotionDatabaseId] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [errors, setErrors] = useState<{
    openai?: string;
    notion?: string;
  }>({});

  // Notion Databases 相關狀態
  const [databases, setDatabases] = useState<NotionDatabase[]>([]);
  const [isLoadingDatabases, setIsLoadingDatabases] = useState(false);
  const [databaseError, setDatabaseError] = useState('');

  // 載入已儲存的設定
  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // 當設定載入完成後，更新表單
  useEffect(() => {
    if (settings) {
      setOpenaiApiKey(settings.openaiApiKey || '');
      setNotionApiKey(settings.notionApiKey || '');
      setNotionDatabaseId(settings.notionDatabaseId || '');
    }
  }, [settings]);

  // 驗證表單
  const validateForm = (): boolean => {
    const newErrors: { openai?: string; notion?: string } = {};

    const openaiValidation = validateOpenAIKey(openaiApiKey);
    if (!openaiValidation.valid) {
      newErrors.openai = openaiValidation.message;
    }

    const notionValidation = validateNotionKey(notionApiKey);
    if (!notionValidation.valid) {
      newErrors.notion = notionValidation.message;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // 儲存設定
  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    setIsSaving(true);
    setSaveMessage('');

    try {
      await updateSettings({
        openaiApiKey: openaiApiKey.trim(),
        notionApiKey: notionApiKey.trim(),
        notionDatabaseId: notionDatabaseId.trim()
      });

      setSaveMessage('✓ 設定已儲存');
      setTimeout(() => setSaveMessage(''), 3000);
    } catch (error) {
      setSaveMessage('儲存失敗，請重試');
      console.error('儲存設定失敗:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // 驗證 API Keys
  const handleVerify = async () => {
    if (!validateForm()) {
      return;
    }

    setIsVerifying(true);
    setSaveMessage('');
    setErrors({});

    try {
      const openaiResult = await verifyOpenAIKey(openaiApiKey);
      const notionResult = await verifyNotionKey(notionApiKey);

      const newErrors: { openai?: string; notion?: string } = {};

      if (!openaiResult.valid) {
        newErrors.openai = openaiResult.error || '驗證失敗';
      }

      if (!notionResult.valid) {
        newErrors.notion = notionResult.error || '驗證失敗';
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        setSaveMessage('❌ API Keys 驗證失敗');
      } else {
        setSaveMessage('✓ API Keys 驗證成功');
        // 驗證成功後自動儲存
        await updateSettings({
          openaiApiKey: openaiApiKey.trim(),
          notionApiKey: notionApiKey.trim(),
          notionDatabaseId: notionDatabaseId.trim()
        });
        // 如果 Notion 驗證成功，自動載入 Databases
        if (notionResult.valid) {
          await loadDatabases();
        }
      }
    } catch (error) {
      setSaveMessage('驗證過程發生錯誤');
      console.error('驗證失敗:', error);
    } finally {
      setIsVerifying(false);
    }
  };

  // 載入 Notion Databases
  const loadDatabases = async () => {
    if (!notionApiKey || !notionApiKey.trim().startsWith('secret_')) {
      setDatabaseError('請先輸入有效的 Notion API Key');
      return;
    }

    setIsLoadingDatabases(true);
    setDatabaseError('');

    try {
      // 初始化 Notion 服務
      notionService.initialize(notionApiKey.trim());

      // 獲取 Databases
      const dbs = await notionService.getDatabases();
      setDatabases(dbs);

      if (dbs.length === 0) {
        setDatabaseError('未找到可用的 Databases。請確認 Notion Integration 已連接到至少一個 Database。');
      }
    } catch (error: any) {
      console.error('載入 Databases 失敗:', error);
      setDatabaseError(error.message || '載入 Databases 失敗');
      setDatabases([]);
    } finally {
      setIsLoadingDatabases(false);
    }
  };

  return (
    <div style={{
      maxWidth: '800px',
      margin: '0 auto',
      padding: '40px 20px'
    }}>
      <div style={{
        background: 'white',
        borderRadius: '8px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        padding: '30px'
      }}>
        <h1 style={{
          fontSize: '24px',
          color: '#333',
          marginTop: 0,
          marginBottom: '10px'
        }}>
          Record2Docs 設定
        </h1>
        <p style={{
          color: '#666',
          fontSize: '14px',
          marginBottom: '30px'
        }}>
          設定 API Keys 以開始使用轉錄功能
        </p>

        {/* OpenAI API Key */}
        <div style={{ marginBottom: '25px' }}>
          <label style={{
            display: 'block',
            fontSize: '14px',
            fontWeight: '500',
            color: '#333',
            marginBottom: '8px'
          }}>
            OpenAI API Key <span style={{ color: 'red' }}>*</span>
          </label>
          <input
            type="password"
            value={openaiApiKey}
            onChange={(e) => {
              setOpenaiApiKey(e.target.value);
              if (errors.openai) {
                setErrors({ ...errors, openai: undefined });
              }
            }}
            placeholder="sk-..."
            style={{
              width: '100%',
              padding: '10px',
              border: `1px solid ${errors.openai ? '#dc3545' : '#ddd'}`,
              borderRadius: '4px',
              fontSize: '14px',
              boxSizing: 'border-box'
            }}
          />
          {errors.openai && (
            <small style={{ color: '#dc3545', fontSize: '12px', marginTop: '5px', display: 'block' }}>
              {errors.openai}
            </small>
          )}
          <small style={{ color: '#666', fontSize: '12px', marginTop: '5px', display: 'block' }}>
            用於 Whisper 語音轉文字和 GPT 摘要生成
          </small>
        </div>

        {/* Notion API Key */}
        <div style={{ marginBottom: '25px' }}>
          <label style={{
            display: 'block',
            fontSize: '14px',
            fontWeight: '500',
            color: '#333',
            marginBottom: '8px'
          }}>
            Notion API Key <span style={{ color: 'red' }}>*</span>
          </label>
          <input
            type="password"
            value={notionApiKey}
            onChange={(e) => {
              setNotionApiKey(e.target.value);
              if (errors.notion) {
                setErrors({ ...errors, notion: undefined });
              }
            }}
            placeholder="secret_..."
            style={{
              width: '100%',
              padding: '10px',
              border: `1px solid ${errors.notion ? '#dc3545' : '#ddd'}`,
              borderRadius: '4px',
              fontSize: '14px',
              boxSizing: 'border-box'
            }}
          />
          {errors.notion && (
            <small style={{ color: '#dc3545', fontSize: '12px', marginTop: '5px', display: 'block' }}>
              {errors.notion}
            </small>
          )}
          <small style={{ color: '#666', fontSize: '12px', marginTop: '5px', display: 'block' }}>
            用於建立 Notion 頁面儲存逐字稿
          </small>
        </div>

        {/* Notion Database */}
        <div style={{ marginBottom: '30px' }}>
          <label style={{
            display: 'block',
            fontSize: '14px',
            fontWeight: '500',
            color: '#333',
            marginBottom: '8px'
          }}>
            Notion Database <span style={{ color: 'red' }}>*</span>
          </label>

          <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
            <button
              onClick={loadDatabases}
              disabled={isLoadingDatabases || !notionApiKey}
              style={{
                padding: '10px 16px',
                background: isLoadingDatabases ? '#ccc' : '#4285f4',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: (isLoadingDatabases || !notionApiKey) ? 'not-allowed' : 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                whiteSpace: 'nowrap'
              }}
            >
              {isLoadingDatabases ? '載入中...' : '載入 Databases'}
            </button>

            {databases.length > 0 && (
              <select
                value={notionDatabaseId}
                onChange={(e) => setNotionDatabaseId(e.target.value)}
                style={{
                  flex: 1,
                  padding: '10px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px',
                  boxSizing: 'border-box',
                  backgroundColor: 'white'
                }}
              >
                <option value="">請選擇 Database</option>
                {databases.map((db) => (
                  <option key={db.id} value={db.id}>
                    {db.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          {databaseError && (
            <small style={{ color: '#dc3545', fontSize: '12px', marginTop: '5px', display: 'block' }}>
              {databaseError}
            </small>
          )}

          {databases.length > 0 && (
            <small style={{ color: '#28a745', fontSize: '12px', marginTop: '5px', display: 'block' }}>
              ✓ 找到 {databases.length} 個 Databases
            </small>
          )}

          <small style={{ color: '#666', fontSize: '12px', marginTop: '5px', display: 'block' }}>
            {databases.length === 0
              ? '請先驗證 Notion API Key，然後點擊「載入 Databases」按鈕'
              : '選擇要儲存逐字稿的 Database'}
          </small>
        </div>

        {/* Buttons */}
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={handleVerify}
            disabled={isSaving || isVerifying}
            style={{
              padding: '12px 24px',
              background: isVerifying ? '#ccc' : '#28a745',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: isVerifying ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            {isVerifying ? '驗證中...' : '驗證 API Keys'}
          </button>

          <button
            onClick={handleSave}
            disabled={isSaving || isVerifying}
            style={{
              padding: '12px 24px',
              background: isSaving ? '#ccc' : '#4285f4',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: isSaving ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            {isSaving ? '儲存中...' : '儲存設定'}
          </button>
        </div>

        {/* Save Message */}
        {saveMessage && (
          <div style={{
            marginTop: '15px',
            padding: '10px 15px',
            background: saveMessage.startsWith('✓') ? '#d4edda' : '#f8d7da',
            border: `1px solid ${saveMessage.startsWith('✓') ? '#c3e6cb' : '#f5c6cb'}`,
            borderRadius: '4px',
            color: saveMessage.startsWith('✓') ? '#155724' : '#721c24',
            fontSize: '14px'
          }}>
            {saveMessage}
          </div>
        )}

        {/* Help Section */}
        <div style={{
          marginTop: '40px',
          padding: '20px',
          background: '#f8f9fa',
          borderRadius: '6px',
          borderLeft: '4px solid #4285f4'
        }}>
          <h3 style={{ marginTop: 0, fontSize: '16px', color: '#333' }}>如何取得 API Keys？</h3>

          <div style={{ marginBottom: '15px' }}>
            <h4 style={{ fontSize: '14px', color: '#555', marginBottom: '5px' }}>OpenAI API Key:</h4>
            <p style={{ fontSize: '13px', color: '#666', margin: 0 }}>
              前往 <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" style={{ color: '#4285f4' }}>
                platform.openai.com/api-keys
              </a> 建立 API Key
            </p>
          </div>

          <div>
            <h4 style={{ fontSize: '14px', color: '#555', marginBottom: '5px' }}>Notion API Key:</h4>
            <p style={{ fontSize: '13px', color: '#666', margin: 0 }}>
              前往 <a href="https://www.notion.so/my-integrations" target="_blank" rel="noopener noreferrer" style={{ color: '#4285f4' }}>
                notion.so/my-integrations
              </a> 建立 Integration
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Options;
