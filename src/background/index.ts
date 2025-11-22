// Background Service Worker
import { whisperService } from '../services/whisper';
import { gptService } from '../services/gpt';
import { notionService } from '../services/notion';
import { slackService } from '../services/slack';
import { translationService } from '../services/translation';
import { toTraditionalChinese } from '../utils/opencc';
import { getSettings } from '../services/storage';
import type { TranscriptionResult, TranscriptionProgress, NotionPageParams } from '../types';

console.log('Record2Docs Background Service Worker 已載入');

// 監聽擴充功能安裝
chrome.runtime.onInstalled.addListener(() => {
  console.log('Record2Docs 已安裝');
});

// 監聽來自 content script、popup 或 sidepanel 的訊息
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  console.log('收到訊息:', message);

  // 使用異步處理訊息
  (async () => {
    try {
      switch (message.type) {
        case 'TRANSCRIBE_SINGLE_SEGMENT':
          // 轉錄單個分段
          const transcription = await handleTranscribeSingleSegment(message.audioData);
          sendResponse({ success: true, transcription });
          break;

        case 'GENERATE_FINAL_SUMMARY':
          // 生成最終摘要
          const result = await handleGenerateFinalSummary(message.fullTranscript, message.totalDuration);
          sendResponse({ success: true, result });
          break;

        case 'START_TRANSCRIPTION_WITH_AUDIO':
          // 新的轉錄方式：直接接收音訊數據
          handleStartTranscriptionWithAudio(message.audioData);
          sendResponse({ success: true });
          break;

        case 'GET_NOTION_DATABASES':
          const databases = await handleGetNotionDatabases(message.apiKey);
          sendResponse({ success: true, databases });
          break;

        case 'SAVE_TO_NOTION':
          await handleSaveToNotion(message.payload);
          sendResponse({ success: true });
          break;

        case 'TEST_SLACK_CONNECTION':
          const testResult = await handleTestSlackConnection(message.payload);
          sendResponse(testResult);
          break;

        case 'SEND_TO_SLACK':
          await handleSendToSlack(message.payload);
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ success: false, error: '未知的訊息類型' });
      }
    } catch (error: any) {
      console.error('處理訊息時發生錯誤:', error);
      sendResponse({ success: false, error: error.message });
    }
  })();

  return true; // 保持訊息通道開放（異步響應）
});

/**
 * 轉錄單個分段
 */
async function handleTranscribeSingleSegment(audioData: { data: ArrayBuffer, type: string, size: number }): Promise<string> {
  try {
    console.log('開始轉錄單個分段，大小:', (audioData.size / 1024 / 1024).toFixed(2), 'MB');
    console.log('音訊格式:', audioData.type);

    // 載入 API Key
    const settings = await getSettings();
    if (!settings.openaiApiKey) {
      throw new Error('未設定 OpenAI API Key');
    }

    // 初始化 Whisper 服務
    whisperService.initialize(settings.openaiApiKey);

    // 將 ArrayBuffer 轉換為 Blob，確保有正確的 MIME type
    const mimeType = audioData.type || 'audio/webm;codecs=opus';
    const blob = new Blob([audioData.data], { type: mimeType });

    console.log('Blob 建立完成，大小:', (blob.size / 1024 / 1024).toFixed(2), 'MB', 'type:', blob.type);

    // 轉錄
    const transcriptionResult = await whisperService.transcribeAudio(blob);

    // 繁體中文轉換
    const traditionalTranscription = toTraditionalChinese(transcriptionResult.text);

    console.log('單個分段轉錄完成');
    return traditionalTranscription;
  } catch (error: any) {
    console.error('轉錄單個分段失敗:', error);
    throw error;
  }
}

/**
 * 生成最終摘要
 */
async function handleGenerateFinalSummary(fullTranscript: string, totalDuration: number): Promise<TranscriptionResult> {
  try {
    console.log('開始生成最終摘要...');

    // 載入 API Key
    const settings = await getSettings();
    if (!settings.openaiApiKey) {
      throw new Error('未設定 OpenAI API Key');
    }

    // 初始化 GPT 服務
    gptService.initialize(settings.openaiApiKey);

    // 生成摘要
    const summaryResult = await gptService.generateSummary(fullTranscript, {
      includeActionItems: true,
      language: 'zh-TW'
    });

    // 繁體中文轉換摘要
    const summary = {
      outline: summaryResult.outline?.map(item => ({
        title: toTraditionalChinese(item.title),
        description: item.description ? toTraditionalChinese(item.description) : undefined,
        timestamp: item.timestamp
      })),
      brief: toTraditionalChinese(summaryResult.summary),
      keyPoints: summaryResult.keyPoints.map(p => toTraditionalChinese(p)),
      actionItems: summaryResult.actionItems?.map(a => toTraditionalChinese(a))
    };

    // 計算成本
    const whisperCost = whisperService.estimateCost(totalDuration);
    let gptCost = gptService.estimateCost(fullTranscript.length);
    let translationCost = 0;

    // 翻譯處理（如果啟用）
    let translatedTranscript: string | undefined;
    let briefTranslated: string | undefined;
    let keyPointsTranslated: string[] | undefined;
    let actionItemsTranslated: string[] | undefined;

    if (settings.translation?.enabled) {
      const { sourceLanguage, targetLanguage } = settings.translation;

      if (sourceLanguage !== targetLanguage) {
        console.log(`開始翻譯：${sourceLanguage} -> ${targetLanguage}`);

        // 初始化翻譯服務
        translationService.initialize(settings.openaiApiKey);

        // 翻譯轉錄結果
        const translationResult = await translationService.translateTranscription(
          fullTranscript,
          {
            brief: summary.brief,
            keyPoints: summary.keyPoints,
            actionItems: summary.actionItems
          },
          sourceLanguage,
          targetLanguage
        );

        translatedTranscript = translationResult.translatedTranscript;
        briefTranslated = translationResult.briefTranslated;
        keyPointsTranslated = translationResult.keyPointsTranslated;
        actionItemsTranslated = translationResult.actionItemsTranslated;

        // 計算翻譯成本
        translationCost = translationService.estimateCost(fullTranscript.length + summary.brief.length);

        console.log('翻譯完成');
        translationService.cleanup();
      }
    }

    // 建立轉錄結果
    const result: TranscriptionResult = {
      fullTranscript,
      translatedTranscript,
      segments: [],
      summary: {
        ...summary,
        briefTranslated,
        keyPointsTranslated,
        actionItemsTranslated
      },
      duration: totalDuration,
      sourceLanguage: settings.translation?.sourceLanguage,
      targetLanguage: settings.translation?.targetLanguage,
      cost: {
        whisper: whisperCost,
        gpt: gptCost,
        translation: translationCost,
        total: whisperCost + gptCost + translationCost
      }
    };

    console.log('最終摘要生成完成');
    console.log('成本估算:', result.cost);

    return result;
  } catch (error: any) {
    console.error('生成最終摘要失敗:', error);
    throw error;
  } finally {
    gptService.cleanup();
  }
}

/**
 * 處理獲取 Notion Databases
 */
async function handleGetNotionDatabases(apiKey: string): Promise<any[]> {
  try {
    notionService.initialize(apiKey);
    const databases = await notionService.getDatabases();
    return databases;
  } catch (error: any) {
    console.error('獲取 Notion Databases 失敗:', error);
    throw error;
  }
}

/**
 * 處理測試 Slack 連接
 */
async function handleTestSlackConnection(slackSettings: any): Promise<{ success: boolean; message: string }> {
  try {
    console.log('測試 Slack 連接...');
    slackService.initialize(slackSettings);
    const result = await slackService.testConnection();
    return result;
  } catch (error: any) {
    console.error('測試 Slack 連接失敗:', error);
    return {
      success: false,
      message: error.message || '測試連接失敗'
    };
  }
}

/**
 * 處理發送到 Slack
 */
async function handleSendToSlack(data: any): Promise<void> {
  try {
    console.log('開始發送到 Slack:', data);

    // 獲取設定
    const settings = await getSettings();

    if (!settings.slack?.enabled) {
      throw new Error('Slack 功能未啟用');
    }

    // 初始化 Slack 服務
    slackService.initialize(settings.slack);

    // 從 payload 中提取資料
    const result: TranscriptionResult = data.result;
    const meetingTitle = data.title || `會議記錄 - ${new Date().toLocaleString('zh-TW')}`;

    // 發送到 Slack
    await slackService.sendTranscriptionResult(result, {
      title: meetingTitle,
      videoInfo: data.videoInfo
    });

    // 發送成功通知
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
      title: 'Record2Docs',
      message: '會議記錄已成功發送至 Slack！'
    });

    console.log('Slack 訊息已發送');
  } catch (error: any) {
    console.error('發送到 Slack 失敗:', error);

    // 發送錯誤通知
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
      title: 'Record2Docs - 錯誤',
      message: `發送失敗：${error.message}`
    });

    throw error;
  }
}

/**
 * 處理開始轉錄（接收音訊數據）
 */
async function handleStartTranscriptionWithAudio(audioData: Array<{ data: ArrayBuffer, type: string, size: number }>): Promise<void> {
  try {
    if (!audioData || audioData.length === 0) {
      throw new Error('沒有音訊分段可轉錄');
    }

    console.log(`開始轉錄，共 ${audioData.length} 個音訊分段`);

    // 通知進度：開始轉錄
    notifyTranscriptionProgress({
      stage: 'transcribing',
      current: 0,
      total: audioData.length,
      percentage: 0,
      message: '正在初始化轉錄服務...'
    });

    // 載入 API Keys
    const settings = await getSettings();
    if (!settings.openaiApiKey) {
      throw new Error('未設定 OpenAI API Key');
    }

    // 初始化服務
    whisperService.initialize(settings.openaiApiKey);
    gptService.initialize(settings.openaiApiKey);

    // 將 ArrayBuffer 轉換回 Blob
    const audioBlobs = audioData.map(data => new Blob([data.data], { type: data.type }));

    // 批次轉錄音訊
    const transcriptions = await whisperService.transcribeSegments(
      audioBlobs,
      (progress) => {
        notifyTranscriptionProgress({
          stage: 'transcribing',
          current: progress.current,
          total: progress.total,
          percentage: progress.percentage,
          message: `正在轉錄第 ${progress.current}/${progress.total} 段...`
        });
      }
    );

    // 合併轉錄結果
    let fullTranscript = whisperService.mergeTranscriptions(transcriptions);

    // 繁體中文轉換
    console.log('轉換為繁體中文...');
    fullTranscript = toTraditionalChinese(fullTranscript);

    // 通知進度：生成摘要
    notifyTranscriptionProgress({
      stage: 'summarizing',
      current: audioData.length,
      total: audioData.length,
      percentage: 80,
      message: '正在生成會議摘要...'
    });

    // 生成摘要
    const summaryResult = await gptService.generateSummary(fullTranscript, {
      includeActionItems: true,
      language: 'zh-TW'
    });

    // 繁體中文轉換摘要
    const summary = {
      outline: summaryResult.outline?.map(item => ({
        title: toTraditionalChinese(item.title),
        description: item.description ? toTraditionalChinese(item.description) : undefined,
        timestamp: item.timestamp
      })),
      brief: toTraditionalChinese(summaryResult.summary),
      keyPoints: summaryResult.keyPoints.map(p => toTraditionalChinese(p)),
      actionItems: summaryResult.actionItems?.map(a => toTraditionalChinese(a))
    };

    // 計算總時長（假設每個分段約 5 分鐘）
    const totalDuration = audioData.length * 5 * 60 * 1000;

    // 計算成本
    const whisperCost = whisperService.estimateCost(totalDuration);
    let gptCost = gptService.estimateCost(fullTranscript.length);
    let translationCost = 0;

    // 翻譯處理（如果啟用）
    let translatedTranscript: string | undefined;
    let briefTranslated: string | undefined;
    let keyPointsTranslated: string[] | undefined;
    let actionItemsTranslated: string[] | undefined;

    if (settings.translation?.enabled) {
      const { sourceLanguage, targetLanguage } = settings.translation;

      if (sourceLanguage !== targetLanguage) {
        console.log(`開始翻譯：${sourceLanguage} -> ${targetLanguage}`);

        // 通知進度：正在翻譯
        notifyTranscriptionProgress({
          stage: 'summarizing',
          current: audioData.length,
          total: audioData.length,
          percentage: 90,
          message: '正在翻譯內容...'
        });

        // 初始化翻譯服務
        translationService.initialize(settings.openaiApiKey);

        // 翻譯轉錄結果
        const translationResult = await translationService.translateTranscription(
          fullTranscript,
          {
            brief: summary.brief,
            keyPoints: summary.keyPoints,
            actionItems: summary.actionItems
          },
          sourceLanguage,
          targetLanguage
        );

        translatedTranscript = translationResult.translatedTranscript;
        briefTranslated = translationResult.briefTranslated;
        keyPointsTranslated = translationResult.keyPointsTranslated;
        actionItemsTranslated = translationResult.actionItemsTranslated;

        // 計算翻譯成本
        translationCost = translationService.estimateCost(fullTranscript.length + summary.brief.length);

        console.log('翻譯完成');
        translationService.cleanup();
      }
    }

    // 建立轉錄結果
    const result: TranscriptionResult = {
      fullTranscript,
      translatedTranscript,
      segments: [], // TODO: 如果需要分段逐字稿，可以在這裡處理
      summary: {
        ...summary,
        briefTranslated,
        keyPointsTranslated,
        actionItemsTranslated
      },
      duration: totalDuration,
      sourceLanguage: settings.translation?.sourceLanguage,
      targetLanguage: settings.translation?.targetLanguage,
      cost: {
        whisper: whisperCost,
        gpt: gptCost,
        translation: translationCost,
        total: whisperCost + gptCost + translationCost
      }
    };

    // 通知完成
    notifyTranscriptionProgress({
      stage: 'completed',
      current: audioData.length,
      total: audioData.length,
      percentage: 100,
      message: '轉錄完成！'
    });

    // 發送轉錄結果
    chrome.runtime.sendMessage({
      type: 'TRANSCRIPTION_COMPLETED',
      payload: result
    }).catch(() => {});

    console.log('轉錄流程完成');
    console.log('成本估算:', result.cost);

    // 發送 Slack 通知（如果已啟用）
    try {
      if (settings.slack?.enabled) {
        console.log('發送 Slack 通知...');
        slackService.initialize(settings.slack);
        await slackService.sendTranscriptionResult(result, {
          title: `會議記錄 - ${new Date().toLocaleString('zh-TW')}`
        });
        console.log('Slack 通知已發送');
      }
    } catch (error: any) {
      console.error('發送 Slack 通知失敗:', error);
      // 不影響主流程，僅記錄錯誤
    }
  } catch (error: any) {
    console.error('轉錄失敗:', error);

    // 通知錯誤
    notifyTranscriptionProgress({
      stage: 'error',
      current: 0,
      total: audioData?.length || 0,
      percentage: 0,
      message: '轉錄失敗',
      error: error.message
    });

    // 發送錯誤訊息
    chrome.runtime.sendMessage({
      type: 'TRANSCRIPTION_ERROR',
      payload: { error: error.message }
    }).catch(() => {});
  } finally {
    // 清理服務
    whisperService.cleanup();
    gptService.cleanup();
  }
}

/**
 * 通知轉錄進度
 */
function notifyTranscriptionProgress(progress: TranscriptionProgress): void {
  chrome.runtime.sendMessage({
    type: 'TRANSCRIPTION_PROGRESS',
    payload: progress
  }).catch(() => {
    // sidepanel 可能未開啟，忽略錯誤
  });
}

/**
 * 處理儲存到 Notion
 */
async function handleSaveToNotion(data: any): Promise<void> {
  try {
    console.log('開始儲存到 Notion:', data);

    // 發送進度通知
    notifyTranscriptionProgress({
      stage: 'saving',
      current: 0,
      total: 1,
      percentage: 0,
      message: '準備儲存至 Notion...',
    });

    // 獲取設定
    const settings = await getSettings();

    if (!settings.notionApiKey) {
      throw new Error('Notion API Key 尚未設定');
    }

    if (!settings.notionDatabaseId) {
      throw new Error('Notion Database 尚未選擇');
    }

    // 初始化 Notion 服務
    notionService.initialize(settings.notionApiKey);

    // 從 payload 中提取資料
    const result: TranscriptionResult = data.result;
    const meetingTitle = data.title || `會議記錄 - ${new Date().toLocaleString('zh-TW')}`;

    // 建立 Notion 頁面參數
    const pageParams: NotionPageParams = {
      title: meetingTitle,
      date: new Date().toLocaleString('zh-TW', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      videoInfo: data.videoInfo, // 如果有 YouTube 影片資訊
      transcript: result.segments || [],
      summary: {
        outline: result.summary?.outline,
        brief: result.summary?.brief || '無法生成摘要',
        keyPoints: result.summary?.keyPoints || [],
        actionItems: result.summary?.actionItems,
      },
      fullTranscript: result.fullTranscript,
    };

    notifyTranscriptionProgress({
      stage: 'saving',
      current: 0,
      total: 1,
      percentage: 50,
      message: '正在建立 Notion 頁面...',
    });

    // 建立 Notion 頁面
    const pageUrl = await notionService.createPage(pageParams, settings.notionDatabaseId);

    notifyTranscriptionProgress({
      stage: 'completed',
      current: 1,
      total: 1,
      percentage: 100,
      message: '已成功儲存至 Notion',
    });

    // 發送成功通知
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
      title: 'Record2Docs',
      message: '會議記錄已成功儲存至 Notion！',
      buttons: [
        {
          title: '開啟 Notion 頁面',
        },
      ],
    });

    // 監聽通知按鈕點擊
    chrome.notifications.onButtonClicked.addListener((_notificationId, buttonIndex) => {
      if (buttonIndex === 0 && pageUrl) {
        chrome.tabs.create({ url: pageUrl });
      }
    });

    console.log('Notion 頁面已建立:', pageUrl);
  } catch (error: any) {
    console.error('儲存到 Notion 失敗:', error);

    notifyTranscriptionProgress({
      stage: 'error',
      current: 0,
      total: 1,
      percentage: 0,
      error: error.message || '儲存失敗',
    });

    // 發送錯誤通知
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-48.png'),
      title: 'Record2Docs - 錯誤',
      message: `儲存失敗：${error.message}`,
    });

    throw error;
  }
}

// 監聽側邊欄開啟請求
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error: Error) => console.error(error));
