// 全局狀態管理 (Zustand)
import { create } from 'zustand';
import { Settings, TranscriptionState, TranscriptSegment } from '../types';
import { getSettings, saveSettings } from '../services/storage';

interface AppState {
  // 設定狀態
  settings: Settings;
  isSettingsLoaded: boolean;

  // 轉錄狀態
  transcription: TranscriptionState;

  // 載入狀態
  isLoading: boolean;
  error: string | null;

  // Actions
  loadSettings: () => Promise<void>;
  updateSettings: (settings: Partial<Settings>) => Promise<void>;
  setError: (error: string | null) => void;
  setLoading: (loading: boolean) => void;

  // 轉錄相關 Actions
  startRecording: () => void;
  stopRecording: () => void;
  addTranscriptSegment: (segment: TranscriptSegment) => void;
  clearTranscript: () => void;
}

export const useStore = create<AppState>((set, get) => ({
  // 初始狀態
  settings: {
    openaiApiKey: '',
    notionApiKey: '',
    notionDatabaseId: ''
  },
  isSettingsLoaded: false,

  transcription: {
    isRecording: false,
    isPaused: false,
    segments: []
  },

  isLoading: false,
  error: null,

  // 載入設定
  loadSettings: async () => {
    try {
      set({ isLoading: true, error: null });
      const settings = await getSettings();
      set({
        settings,
        isSettingsLoaded: true,
        isLoading: false
      });
      console.log('設定已載入');
    } catch (error) {
      console.error('載入設定失敗:', error);
      set({
        error: '載入設定失敗',
        isLoading: false
      });
    }
  },

  // 更新設定
  updateSettings: async (newSettings: Partial<Settings>) => {
    try {
      set({ isLoading: true, error: null });

      // 合併現有設定
      const currentSettings = get().settings;
      const updatedSettings = { ...currentSettings, ...newSettings };

      // 儲存到 chrome.storage
      await saveSettings(newSettings);

      // 更新狀態
      set({
        settings: updatedSettings,
        isLoading: false,
        error: null
      });

      console.log('設定已更新');
    } catch (error) {
      console.error('更新設定失敗:', error);
      set({
        error: '更新設定失敗',
        isLoading: false
      });
      throw error;
    }
  },

  // 設定錯誤
  setError: (error: string | null) => {
    set({ error });
  },

  // 設定載入狀態
  setLoading: (loading: boolean) => {
    set({ isLoading: loading });
  },

  // 開始錄製
  startRecording: () => {
    set({
      transcription: {
        isRecording: true,
        isPaused: false,
        startTime: Date.now(),
        segments: []
      }
    });
    console.log('開始錄製');
  },

  // 停止錄製
  stopRecording: () => {
    set((state) => ({
      transcription: {
        ...state.transcription,
        isRecording: false,
        isPaused: false
      }
    }));
    console.log('停止錄製');
  },

  // 新增逐字稿片段
  addTranscriptSegment: (segment: TranscriptSegment) => {
    set((state) => ({
      transcription: {
        ...state.transcription,
        segments: [...state.transcription.segments, segment]
      }
    }));
  },

  // 清除逐字稿
  clearTranscript: () => {
    set({
      transcription: {
        isRecording: false,
        isPaused: false,
        segments: []
      }
    });
    console.log('逐字稿已清除');
  }
}));

// 便利的 Hook
export const useSettings = () => useStore((state) => state.settings);
export const useTranscription = () => useStore((state) => state.transcription);
export const useIsLoading = () => useStore((state) => state.isLoading);
export const useError = () => useStore((state) => state.error);
