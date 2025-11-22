// API Key 驗證服務
import OpenAI from 'openai';
import { Client } from '@notionhq/client';

/**
 * 驗證 OpenAI API Key
 * 透過發送一個簡單的 API 請求來測試 Key 是否有效
 */
export async function verifyOpenAIKey(apiKey: string): Promise<{
  valid: boolean;
  error?: string;
}> {
  try {
    if (!apiKey || !apiKey.trim()) {
      return { valid: false, error: 'API Key 不能為空' };
    }

    const openai = new OpenAI({
      apiKey: apiKey.trim(),
      dangerouslyAllowBrowser: true // Chrome Extension 環境需要
    });

    // 發送一個簡單的請求來驗證 API Key
    await openai.models.list();

    return { valid: true };
  } catch (error: any) {
    console.error('OpenAI API Key 驗證失敗:', error);

    if (error?.status === 401) {
      return { valid: false, error: 'API Key 無效或已過期' };
    }

    if (error?.status === 429) {
      return { valid: false, error: 'API 請求次數已達上限' };
    }

    return {
      valid: false,
      error: error?.message || '驗證失敗，請檢查網路連線'
    };
  }
}

/**
 * 驗證 Notion API Key
 * 透過嘗試獲取用戶資訊來測試 Key 是否有效
 */
export async function verifyNotionKey(apiKey: string): Promise<{
  valid: boolean;
  error?: string;
  userName?: string;
}> {
  try {
    if (!apiKey || !apiKey.trim()) {
      return { valid: false, error: 'API Key 不能為空' };
    }

    const notion = new Client({
      auth: apiKey.trim()
    });

    // 嘗試搜尋頁面來驗證 API Key
    await notion.search({
      page_size: 1
    });

    return {
      valid: true,
      userName: 'Notion 用戶' // Notion API 不提供用戶名稱
    };
  } catch (error: any) {
    console.error('Notion API Key 驗證失敗:', error);

    if (error?.code === 'unauthorized') {
      return { valid: false, error: 'API Key 無效或未授權' };
    }

    if (error?.code === 'restricted_resource') {
      // 即使受限，API Key 仍然是有效的
      return {
        valid: true,
        userName: 'Notion 用戶'
      };
    }

    return {
      valid: false,
      error: error?.message || '驗證失敗，請檢查 API Key'
    };
  }
}

/**
 * 驗證所有 API Keys
 */
export async function verifyAllKeys(
  openaiKey: string,
  notionKey: string
): Promise<{
  openai: { valid: boolean; error?: string };
  notion: { valid: boolean; error?: string };
  allValid: boolean;
}> {
  const [openaiResult, notionResult] = await Promise.all([
    verifyOpenAIKey(openaiKey),
    verifyNotionKey(notionKey)
  ]);

  return {
    openai: openaiResult,
    notion: notionResult,
    allValid: openaiResult.valid && notionResult.valid
  };
}
