// 音訊處理服務

// 音訊配置
const AUDIO_CONFIG = {
  sampleRate: 16000, // Whisper API 建議使用 16kHz
  mimeType: 'audio/webm;codecs=opus',
  audioBitsPerSecond: 128000,
  segmentDuration: 1 * 60 * 1000, // 1 分鐘分段（即時轉錄）
  maxFileSize: 20 * 1024 * 1024 // 20MB (Whisper API 限制 25MB，留一些餘裕)
};

/**
 * 音訊錄製管理類別
 */
export class AudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private startTime: number = 0;
  private segmentTimer: NodeJS.Timeout | null = null;
  private onSegmentComplete: ((blob: Blob, duration: number) => void) | null = null;
  private onError: ((error: Error) => void) | null = null;
  private isSegmenting: boolean = false; // 標記是否正在處理分段
  private isStopping: boolean = false; // 標記是否正在停止錄製
  private mimeType: string = ''; // 儲存 MIME 類型

  /**
   * 初始化音訊錄製
   * @param stream MediaStream 物件
   */
  async initialize(stream: MediaStream): Promise<void> {
    try {
      this.stream = stream;

      // 檢查瀏覽器支援的 MIME 類型
      this.mimeType = this.getSupportedMimeType();
      console.log('使用 MIME 類型:', this.mimeType);

      // 建立 MediaRecorder
      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType: this.mimeType,
        audioBitsPerSecond: AUDIO_CONFIG.audioBitsPerSecond
      });

      // 監聽資料事件
      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      // 監聽停止事件
      this.mediaRecorder.onstop = () => {
        // 只有在非分段情況下才處理停止（避免重複處理）
        if (!this.isSegmenting) {
          this.handleRecordingStop();
        }
      };

      // 監聽錯誤事件
      this.mediaRecorder.onerror = (event: Event) => {
        const error = new Error('MediaRecorder 錯誤');
        console.error('MediaRecorder 錯誤:', event);
        if (this.onError) {
          this.onError(error);
        }
      };

      console.log('AudioRecorder 初始化成功');
    } catch (error) {
      console.error('初始化 AudioRecorder 失敗:', error);
      throw error;
    }
  }

  /**
   * 開始錄製
   */
  start(): void {
    if (!this.mediaRecorder) {
      throw new Error('MediaRecorder 尚未初始化');
    }

    if (this.mediaRecorder.state === 'recording') {
      console.warn('已經在錄製中');
      return;
    }

    this.audioChunks = [];
    this.startTime = Date.now();
    this.isStopping = false; // 重置停止標記

    // 開始錄製（每秒產生一次資料）
    this.mediaRecorder.start(1000);

    // 設定分段計時器
    this.setupSegmentTimer();

    console.log('開始錄製音訊');
  }

  /**
   * 停止錄製
   */
  stop(): void {
    if (!this.mediaRecorder || this.isStopping) {
      return;
    }

    // 如果正在處理分段，等待完成後再停止
    if (this.isSegmenting) {
      console.log('等待分段處理完成後停止...');
      setTimeout(() => this.stop(), 200);
      return;
    }

    this.isStopping = true;

    if (this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    }

    // 清除分段計時器
    if (this.segmentTimer) {
      clearTimeout(this.segmentTimer);
      this.segmentTimer = null;
    }

    // 停止所有音訊軌道
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
    }

    console.log('停止錄製音訊');
  }

  /**
   * 暫停錄製
   */
  pause(): void {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause();
      console.log('暫停錄製');
    }
  }

  /**
   * 恢復錄製
   */
  resume(): void {
    if (this.mediaRecorder && this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume();
      console.log('恢復錄製');
    }
  }

  /**
   * 設定分段完成回調
   */
  setOnSegmentComplete(callback: (blob: Blob, duration: number) => void): void {
    this.onSegmentComplete = callback;
  }

  /**
   * 設定錯誤回調
   */
  setOnError(callback: (error: Error) => void): void {
    this.onError = callback;
  }

  /**
   * 取得錄製狀態
   */
  getState(): string {
    return this.mediaRecorder?.state || 'inactive';
  }

  /**
   * 取得當前錄製時長（毫秒）
   */
  getDuration(): number {
    if (this.startTime === 0) return 0;
    return Date.now() - this.startTime;
  }

  /**
   * 設定分段計時器
   */
  private setupSegmentTimer(): void {
    this.segmentTimer = setTimeout(() => {
      console.log('達到分段時間，建立新分段');
      this.createSegment();

      // 繼續設定下一個分段計時器
      if (this.mediaRecorder?.state === 'recording') {
        this.setupSegmentTimer();
      }
    }, AUDIO_CONFIG.segmentDuration);
  }

  /**
   * 建立音訊分段
   */
  private createSegment(): void {
    if (this.audioChunks.length === 0) {
      return;
    }

    // 標記正在處理分段
    this.isSegmenting = true;

    const duration = this.getDuration();
    const blob = new Blob(this.audioChunks, { type: this.mimeType });

    console.log(`音訊分段建立完成，大小: ${(blob.size / 1024 / 1024).toFixed(2)} MB`);

    // 觸發分段完成回調
    if (this.onSegmentComplete) {
      this.onSegmentComplete(blob, duration);
    }

    // 重啟 MediaRecorder 以確保下一個分段有完整的文件頭部
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording' && !this.isStopping) {
      console.log('重啟 MediaRecorder 以生成新的初始化段...');

      // 先禁用 ondataavailable，防止舊數據混入新分段
      this.mediaRecorder.ondataavailable = null;

      // 停止當前的 MediaRecorder
      this.mediaRecorder.stop();

      // 清空當前音訊片段，準備下一個分段
      this.audioChunks = [];
      this.startTime = Date.now();

      // 等待 stop 事件處理完成後重新啟動
      setTimeout(() => {
        // 檢查是否已經被外部停止
        if (this.isStopping || !this.stream) {
          console.log('檢測到停止信號，取消重啟 MediaRecorder');
          this.isSegmenting = false;
          return;
        }

        if (this.mediaRecorder && this.stream) {
          // 重新建立 MediaRecorder 以確保有新的初始化段
          this.mediaRecorder = new MediaRecorder(this.stream, {
            mimeType: this.mimeType,
            audioBitsPerSecond: AUDIO_CONFIG.audioBitsPerSecond
          });

          // 重新設置事件監聽器
          this.mediaRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
              this.audioChunks.push(event.data);
            }
          };

          this.mediaRecorder.onstop = () => {
            if (!this.isSegmenting) {
              this.handleRecordingStop();
            }
          };

          this.mediaRecorder.onerror = (event: Event) => {
            const error = new Error('MediaRecorder 錯誤');
            console.error('MediaRecorder 錯誤:', event);
            if (this.onError) {
              this.onError(error);
            }
          };

          // 重新啟動錄製
          this.mediaRecorder.start(1000);

          // 重新設置分段計時器
          this.setupSegmentTimer();

          console.log('MediaRecorder 已重啟，並重新設置分段計時器');
        }

        // 重置分段標記
        this.isSegmenting = false;
      }, 100);
    } else {
      this.isSegmenting = false;
    }
  }

  /**
   * 處理錄製停止
   */
  private handleRecordingStop(): void {
    const duration = this.getDuration();

    if (this.audioChunks.length > 0) {
      const blob = new Blob(this.audioChunks, { type: this.mimeType });

      // 觸發最後一個分段
      if (this.onSegmentComplete) {
        this.onSegmentComplete(blob, duration);
      }

      console.log(`最終音訊分段，大小: ${(blob.size / 1024 / 1024).toFixed(2)} MB`);
    }

    // 清理
    this.audioChunks = [];
    this.startTime = 0;
  }

  /**
   * 取得瀏覽器支援的 MIME 類型
   */
  private getSupportedMimeType(): string {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4'
    ];

    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }

    // 如果都不支援，使用預設
    return '';
  }

  /**
   * 清理資源
   */
  cleanup(): void {
    this.stop();
    this.mediaRecorder = null;
    this.stream = null;
    this.audioChunks = [];
    this.onSegmentComplete = null;
    this.onError = null;
    this.isSegmenting = false;
    this.isStopping = false;
  }
}

/**
 * 請求分頁音訊擷取（Manifest V3）
 * @param streamId - 從 SidePanel 獲取的 Media Stream ID
 */
export async function captureTabAudio(streamId: string): Promise<MediaStream> {
  try {
    console.log('開始擷取分頁音訊，streamId:', streamId);

    // 使用 navigator.mediaDevices.getUserMedia 取得 stream
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      } as any,
      video: false
    });

    if (!stream) {
      throw new Error('無法擷取分頁音訊');
    }

    console.log('成功擷取分頁音訊');
    return stream;
  } catch (error: any) {
    console.error('擷取分頁音訊失敗:', error);
    throw new Error(error.message || '無法擷取分頁音訊');
  }
}

/**
 * 將 Blob 轉換為 File
 */
export function blobToFile(blob: Blob, filename: string): File {
  return new File([blob], filename, {
    type: blob.type,
    lastModified: Date.now()
  });
}

/**
 * 格式化時間戳記 (HH:MM:SS)
 */
export function formatTimestamp(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map(v => v.toString().padStart(2, '0'))
    .join(':');
}

/**
 * 下載音訊檔案（用於測試）
 */
export function downloadAudioBlob(blob: Blob, filename: string = 'recording.webm'): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
