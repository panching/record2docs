// 儲存設定類型
export interface Settings {
  openaiApiKey: string;
  notionApiKey: string;
  notionDatabaseId?: string;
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
  segments: TranscriptSegment[]; // 分段逐字稿
  summary?: {
    outline?: OutlineItem[]; // 會議大綱（新增）
    brief: string; // 簡短摘要
    keyPoints: string[]; // 關鍵重點
    actionItems?: string[]; // 行動項目
  };
  duration: number; // 總時長（毫秒）
  cost?: {
    whisper: number; // Whisper API 成本
    gpt: number; // GPT API 成本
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
    | 'SAVE_TO_NOTION';
  payload?: any;
}
