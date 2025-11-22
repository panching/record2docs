// 本地儲存管理服務
import { Settings, SlackSettings, Language } from '../types';

// 儲存鍵值常數
const STORAGE_KEYS = {
  OPENAI_API_KEY: 'openaiApiKey',
  NOTION_API_KEY: 'notionApiKey',
  NOTION_DATABASE_ID: 'notionDatabaseId',
  SLACK: 'slack',
  TRANSLATION: 'translation',
  SETTINGS: 'settings'
} as const;

/**
 * 儲存設定
 */
export async function saveSettings(settings: Partial<Settings>): Promise<void> {
  try {
    await chrome.storage.local.set(settings);
    console.log('設定已儲存:', Object.keys(settings));
  } catch (error) {
    console.error('儲存設定失敗:', error);
    throw new Error('儲存設定失敗');
  }
}

/**
 * 取得預設設定
 */
export function getDefaultSettings(): Settings {
  return {
    openaiApiKey: '',
    notionApiKey: '',
    notionDatabaseId: '',
    slack: {
      enabled: false,
      authMethod: 'webhook'
    },
    translation: {
      enabled: false,
      sourceLanguage: 'zh-TW' as Language,
      targetLanguage: 'en' as Language,
      bilingualMode: false
    }
  };
}

/**
 * 讀取所有設定
 */
export async function getSettings(): Promise<Settings> {
  try {
    const result = await chrome.storage.local.get([
      STORAGE_KEYS.OPENAI_API_KEY,
      STORAGE_KEYS.NOTION_API_KEY,
      STORAGE_KEYS.NOTION_DATABASE_ID,
      STORAGE_KEYS.SLACK,
      STORAGE_KEYS.TRANSLATION
    ]);

    const defaults = getDefaultSettings();

    return {
      openaiApiKey: result[STORAGE_KEYS.OPENAI_API_KEY] || '',
      notionApiKey: result[STORAGE_KEYS.NOTION_API_KEY] || '',
      notionDatabaseId: result[STORAGE_KEYS.NOTION_DATABASE_ID] || '',
      slack: result[STORAGE_KEYS.SLACK] || defaults.slack,
      translation: result[STORAGE_KEYS.TRANSLATION] || defaults.translation
    };
  } catch (error) {
    console.error('讀取設定失敗:', error);
    return getDefaultSettings();
  }
}

/**
 * 讀取單一設定值
 */
export async function getSetting<K extends keyof Settings>(
  key: K
): Promise<Settings[K] | null> {
  try {
    const result = await chrome.storage.local.get(key);
    return result[key] || null;
  } catch (error) {
    console.error(`讀取設定 ${key} 失敗:`, error);
    return null;
  }
}

/**
 * 檢查是否已設定 API Keys
 */
export async function hasApiKeys(): Promise<boolean> {
  const settings = await getSettings();
  return !!(settings.openaiApiKey && settings.notionApiKey);
}

/**
 * 清除所有設定
 */
export async function clearSettings(): Promise<void> {
  try {
    await chrome.storage.local.clear();
    console.log('所有設定已清除');
  } catch (error) {
    console.error('清除設定失敗:', error);
    throw new Error('清除設定失敗');
  }
}

/**
 * 驗證 OpenAI API Key 格式
 */
export function validateOpenAIKey(key: string): { valid: boolean; message?: string } {
  if (!key || key.trim().length === 0) {
    return { valid: false, message: '請輸入 OpenAI API Key' };
  }

  if (!key.startsWith('sk-')) {
    return { valid: false, message: 'OpenAI API Key 應該以 "sk-" 開頭' };
  }

  if (key.length < 20) {
    return { valid: false, message: 'OpenAI API Key 長度不正確' };
  }

  return { valid: true };
}

/**
 * 驗證 Notion API Key 格式
 */
export function validateNotionKey(key: string): { valid: boolean; message?: string } {
  if (!key || key.trim().length === 0) {
    return { valid: false, message: '請輸入 Notion API Key' };
  }

  if (!key.startsWith('secret_') && !key.startsWith('ntn_')) {
    return { valid: false, message: 'Notion API Key 格式不正確' };
  }

  if (key.length < 30) {
    return { valid: false, message: 'Notion API Key 長度不正確' };
  }

  return { valid: true };
}

/**
 * 驗證 Slack Webhook URL 格式
 */
export function validateSlackWebhook(url: string): { valid: boolean; message?: string } {
  if (!url || url.trim().length === 0) {
    return { valid: false, message: '請輸入 Slack Webhook URL' };
  }

  // Slack Webhook URL 格式: https://hooks.slack.com/services/...
  if (!url.startsWith('https://hooks.slack.com/services/')) {
    return { valid: false, message: 'Webhook URL 格式不正確，應以 "https://hooks.slack.com/services/" 開頭' };
  }

  // 基本 URL 格式驗證
  try {
    new URL(url);
  } catch {
    return { valid: false, message: 'Webhook URL 格式不正確' };
  }

  return { valid: true };
}

/**
 * 驗證 Slack Bot Token 格式
 */
export function validateSlackBotToken(token: string): { valid: boolean; message?: string } {
  if (!token || token.trim().length === 0) {
    return { valid: false, message: '請輸入 Slack Bot Token' };
  }

  // Slack Bot Token 格式: xoxb-...
  if (!token.startsWith('xoxb-')) {
    return { valid: false, message: 'Bot Token 應以 "xoxb-" 開頭' };
  }

  if (token.length < 40) {
    return { valid: false, message: 'Bot Token 長度不正確' };
  }

  return { valid: true };
}

/**
 * 驗證 Slack 設定
 */
export function validateSlackSettings(settings: SlackSettings): { valid: boolean; message?: string } {
  if (!settings.enabled) {
    return { valid: true }; // 未啟用時不需驗證
  }

  if (settings.authMethod === 'webhook') {
    if (!settings.webhookUrl) {
      return { valid: false, message: '請輸入 Webhook URL' };
    }
    return validateSlackWebhook(settings.webhookUrl);
  }

  if (settings.authMethod === 'bot') {
    if (!settings.botToken) {
      return { valid: false, message: '請輸入 Bot Token' };
    }

    const tokenValidation = validateSlackBotToken(settings.botToken);
    if (!tokenValidation.valid) {
      return tokenValidation;
    }

    if (!settings.channel) {
      return { valid: false, message: '請輸入頻道 ID' };
    }
  }

  return { valid: true };
}

/**
 * 監聽儲存變更
 */
export function onStorageChange(
  callback: (changes: { [key: string]: chrome.storage.StorageChange }) => void
): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local') {
      callback(changes);
    }
  });
}
