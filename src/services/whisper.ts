// Whisper API 語音轉文字服務
import OpenAI from 'openai';
import { blobToFile } from './audio';

/**
 * Whisper 轉錄結果
 */
export interface WhisperTranscription {
  text: string;
  language?: string;
  duration?: number;
}

/**
 * 轉錄進度回調
 */
export type TranscriptionProgressCallback = (progress: {
  current: number;
  total: number;
  percentage: number;
  segmentText?: string;
}) => void;

/**
 * Whisper API 服務類別
 */
export class WhisperService {
  private client: OpenAI | null = null;

  /**
   * 初始化 Whisper 服務
   */
  initialize(apiKey: string): void {
    this.client = new OpenAI({
      apiKey,
      dangerouslyAllowBrowser: true // Chrome Extension 環境需要
    });
    console.log('WhisperService 已初始化');
  }

  /**
   * 轉錄單一音訊檔案
   */
  async transcribeAudio(
    audioBlob: Blob,
    options?: {
      language?: string;
      prompt?: string;
    }
  ): Promise<WhisperTranscription> {
    if (!this.client) {
      throw new Error('WhisperService 尚未初始化');
    }

    try {
      // 確保 Blob 有正確的 MIME type
      let blob = audioBlob;
      if (!blob.type || blob.type === '') {
        console.warn('Blob 缺少 MIME type，使用預設值 audio/webm');
        blob = new Blob([audioBlob], { type: 'audio/webm;codecs=opus' });
      }

      console.log(`開始轉錄音訊，大小: ${(blob.size / 1024 / 1024).toFixed(2)} MB, type: ${blob.type}`);

      // 將 Blob 轉換為 File
      const audioFile = blobToFile(
        blob,
        `audio-${Date.now()}.webm`
      );

      console.log(`File 建立完成, name: ${audioFile.name}, type: ${audioFile.type}, size: ${(audioFile.size / 1024 / 1024).toFixed(2)} MB`);

      // 呼叫 Whisper API
      const response = await this.client.audio.transcriptions.create({
        file: audioFile,
        model: 'whisper-1',
        language: options?.language || 'zh', // 中文
        response_format: 'verbose_json',
        prompt: options?.prompt || '這是一段會議錄音，請準確轉錄內容。'
      });

      console.log('轉錄完成');

      return {
        text: response.text,
        language: response.language,
        duration: response.duration
      };
    } catch (error: any) {
      console.error('Whisper API 轉錄失敗:', error);

      // 處理常見錯誤
      if (error?.status === 401) {
        throw new Error('OpenAI API Key 無效或已過期');
      }

      if (error?.status === 429) {
        throw new Error('API 請求次數已達上限，請稍後再試');
      }

      if (error?.status === 413 || error?.message?.includes('size')) {
        throw new Error('音訊檔案過大（超過 25MB），請縮短錄製時間');
      }

      throw new Error(error?.message || '轉錄失敗，請檢查網路連線');
    }
  }

  /**
   * 批次轉錄多個音訊分段
   */
  async transcribeSegments(
    audioSegments: Blob[],
    onProgress?: TranscriptionProgressCallback
  ): Promise<WhisperTranscription[]> {
    if (!this.client) {
      throw new Error('WhisperService 尚未初始化');
    }

    const results: WhisperTranscription[] = [];
    const total = audioSegments.length;

    console.log(`開始批次轉錄，共 ${total} 個分段`);

    for (let i = 0; i < audioSegments.length; i++) {
      const segment = audioSegments[i];

      try {
        // 轉錄當前分段
        const result = await this.transcribeAudio(segment);
        results.push(result);

        // 回報進度
        if (onProgress) {
          onProgress({
            current: i + 1,
            total,
            percentage: Math.round(((i + 1) / total) * 100),
            segmentText: result.text
          });
        }

        console.log(`分段 ${i + 1}/${total} 轉錄完成`);

        // 避免 API 速率限制，每次請求後稍微延遲
        if (i < audioSegments.length - 1) {
          await this.delay(1000); // 延遲 1 秒
        }
      } catch (error: any) {
        console.error(`分段 ${i + 1} 轉錄失敗:`, error);

        // 記錄錯誤但繼續處理其他分段
        results.push({
          text: `[轉錄失敗: ${error.message}]`,
          language: 'zh',
          duration: 0
        });

        // 回報進度（即使失敗）
        if (onProgress) {
          onProgress({
            current: i + 1,
            total,
            percentage: Math.round(((i + 1) / total) * 100)
          });
        }
      }
    }

    console.log('批次轉錄完成');
    return results;
  }

  /**
   * 合併多個轉錄結果
   */
  mergeTranscriptions(transcriptions: WhisperTranscription[]): string {
    return transcriptions
      .map((t, index) => {
        // 如果有多個分段，加上分段標記
        if (transcriptions.length > 1) {
          return `[分段 ${index + 1}]\n${t.text}`;
        }
        return t.text;
      })
      .join('\n\n');
  }

  /**
   * 延遲函數（避免 API 速率限制）
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 檢查 API Key 是否有效
   */
  async validateApiKey(apiKey: string): Promise<boolean> {
    try {
      const tempClient = new OpenAI({
        apiKey,
        dangerouslyAllowBrowser: true
      });

      // 嘗試列出模型
      await tempClient.models.list();
      return true;
    } catch (error) {
      console.error('API Key 驗證失敗:', error);
      return false;
    }
  }

  /**
   * 估算轉錄成本
   * Whisper API: $0.006 / 分鐘
   */
  estimateCost(durationMs: number): number {
    const minutes = durationMs / 1000 / 60;
    return minutes * 0.006;
  }

  /**
   * 清理資源
   */
  cleanup(): void {
    this.client = null;
    console.log('WhisperService 已清理');
  }
}

// 建立單例實例
export const whisperService = new WhisperService();
