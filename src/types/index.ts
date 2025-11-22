// 支援的語言類型
export type Language = 'en' | 'zh-TW' | 'ja' | 'ko';

// 翻譯設定
export interface TranslationSettings {
  enabled: boolean;              // 是否啟用翻譯
  sourceLanguage: Language;      // 原始語言
  targetLanguage: Language;      // 目標語言
  bilingualMode: boolean;        // 雙語模式（同時顯示原文和翻譯）
}

// Slack 設定
export interface SlackSettings {
  enabled: boolean;              // 是否啟用 Slack
  webhookUrl?: string;           // Webhook URL
  botToken?: string;             // Bot Token
  channel?: string;              // 頻道 ID（使用 Bot Token 時需要）
  authMethod: 'webhook' | 'bot'; // 驗證方式
}

// 儲存設定類型
export interface Settings {
  openaiApiKey: string;
  notionApiKey: string;
  notionDatabaseId?: string;

  // Slack 設定
  slack?: SlackSettings;

  // 翻譯設定
  translation?: TranslationSettings;
}

// 轉錄狀態類型
export interface TranscriptionState {
  isRecording: boolean;
  isPaused: boolean;
  startTime?: number;
  segments: TranscriptSegment[];
}

// 逐字稿片段
export interface TranscriptSegment {
  id: string;
  timestamp: string; // HH:MM:SS
  text: string;
  startTime: number; // milliseconds
}

// 會議大綱項目
export interface OutlineItem {
  title: string;
  description?: string;
  timestamp?: string;
}

// YouTube 影片資訊
export interface YouTubeVideoInfo {
  id: string;
  title: string;
  channelName: string;
  thumbnailUrl?: string;
  duration?: number;
}

// Notion 頁面建立參數
export interface NotionPageParams {
  title: string;
  date: string;
  videoInfo?: YouTubeVideoInfo;
  transcript: TranscriptSegment[];
  summary: {
    outline?: OutlineItem[]; // 會議大綱
    brief: string; // 摘要內容
    keyPoints: string[]; // 關鍵重點
    actionItems?: string[]; // 待辦事項
  };
  fullTranscript?: string; // 完整逐字稿（用於 Notion）
}

// 轉錄進度狀態
export interface TranscriptionProgress {
  stage: 'idle' | 'transcribing' | 'summarizing' | 'saving' | 'completed' | 'error';
  current: number;
  total: number;
  percentage: number;
  message?: string;
  error?: string;
}

// 轉錄結果
export interface TranscriptionResult {
  fullTranscript: string; // 完整逐字稿
  translatedTranscript?: string; // 翻譯後逐字稿（如啟用翻譯）
  segments: TranscriptSegment[]; // 分段逐字稿
  translatedSegments?: TranscriptSegment[]; // 翻譯後分段
  summary?: {
    outline?: OutlineItem[]; // 會議大綱
    brief: string; // 簡短摘要
    keyPoints: string[]; // 關鍵重點
    actionItems?: string[]; // 行動項目

    // 翻譯版本
    briefTranslated?: string;
    keyPointsTranslated?: string[];
    actionItemsTranslated?: string[];
  };
  duration: number; // 總時長（毫秒）

  // 語言資訊
  sourceLanguage?: Language;
  targetLanguage?: Language;

  cost?: {
    whisper: number; // Whisper API 成本
    gpt: number; // GPT API 成本
    translation?: number; // 翻譯成本
    total: number; // 總成本
  };
}

// 訊息類型（用於 background 與 content script 通訊）
export interface ChromeMessage {
  type:
    | 'START_RECORDING'
    | 'STOP_RECORDING'
    | 'PAUSE_RECORDING'
    | 'RESUME_RECORDING'
    | 'GET_RECORDING_STATE'
    | 'START_TRANSCRIPTION' // 新增：開始轉錄
    | 'GET_TRANSCRIPT'
    | 'SAVE_TO_NOTION'
    | 'SEND_TO_SLACK' // 新增：發送到 Slack
    | 'TEST_SLACK_CONNECTION'; // 新增：測試 Slack 連接
  payload?: any;
}
