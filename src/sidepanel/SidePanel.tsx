import React, { useState, useEffect, useRef } from 'react';
import {
  Mic, Settings, Lightbulb, AlertTriangle, FileText, Save, MessageSquare,
  Pause, Play, Square, Key, Book, Languages, RefreshCw, DollarSign,
  List, CheckSquare, FlaskConical, Clock
} from 'lucide-react';
import { formatTimestamp, AudioRecorder } from '../services/audio';
import { getSettings, saveSettings } from '../services/storage';
import { whisperService } from '../services/whisper';
import { toTraditionalChinese } from '../utils/opencc';
import type { TranscriptionProgress, TranscriptionResult, SlackSettings, TranslationSettings, Language } from '../types';

interface AudioSegmentInfo {
  index: number;
  duration: number;
  size: number;
  timestamp: number;
  transcription?: string; // 轉錄結果
  isTranscribing?: boolean; // 是否正在轉錄
  transcriptionError?: string; // 轉錄錯誤
}

const SidePanel: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<'recording' | 'settings'>('recording');
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [duration, setDuration] = useState(0);
  const [segments, setSegments] = useState<AudioSegmentInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [transcriptionProgress, setTranscriptionProgress] = useState<TranscriptionProgress | null>(null);
  const [transcriptionResult, setTranscriptionResult] = useState<TranscriptionResult | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRecorderRef = useRef<AudioRecorder | null>(null);
  const audioSegmentsRef = useRef<Blob[]>([]); // 儲存音訊 Blob

  // 設定頁面狀態
  const [openaiApiKey, setOpenaiApiKey] = useState('');
  const [notionApiKey, setNotionApiKey] = useState('');
  const [notionDatabaseId, setNotionDatabaseId] = useState('');
  const [databases, setDatabases] = useState<Array<{id: string; title: string}>>([]);
  const [isLoadingDatabases, setIsLoadingDatabases] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  // Slack 設定狀態
  const [slackSettings, setSlackSettings] = useState<SlackSettings>({
    enabled: false,
    authMethod: 'webhook'
  });
  const [isTestingSlack, setIsTestingSlack] = useState(false);

  // 翻譯設定狀態
  const [translationSettings, setTranslationSettings] = useState<TranslationSettings>({
    enabled: false,
    sourceLanguage: 'zh-TW' as Language,
    targetLanguage: 'en' as Language,
    bilingualMode: false
  });

  // 初始化：載入設定和監聽訊息
  useEffect(() => {
    // 載入已儲存的設定
    loadSettings();

    // 監聽來自 background 的訊息（只處理轉錄相關訊息）
    const messageListener = (message: any) => {
      console.log('SidePanel 收到訊息:', message);

      switch (message.type) {
        case 'TRANSCRIPTION_PROGRESS':
          setTranscriptionProgress(message.payload);
          break;

        case 'TRANSCRIPTION_COMPLETED':
          setTranscriptionProgress(null);
          setTranscriptionResult(message.payload);
          setIsSaving(false);
          break;

        case 'TRANSCRIPTION_ERROR':
          setError(message.payload?.error || '轉錄失敗');
          setTranscriptionProgress(null);
          setIsSaving(false);
          break;
      }
    };

    chrome.runtime.onMessage.addListener(messageListener);

    return () => {
      chrome.runtime.onMessage.removeListener(messageListener);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  // 載入設定
  const loadSettings = async () => {
    try {
      const settings = await getSettings();
      if (settings.openaiApiKey) setOpenaiApiKey(settings.openaiApiKey);
      if (settings.notionApiKey) setNotionApiKey(settings.notionApiKey);
      if (settings.notionDatabaseId) setNotionDatabaseId(settings.notionDatabaseId);
      if (settings.slack) setSlackSettings(settings.slack);
      if (settings.translation) setTranslationSettings(settings.translation);
    } catch (error) {
      console.error('載入設定失敗:', error);
    }
  };

  // 儲存 OpenAI API Key
  const saveOpenAIKey = async () => {
    try {
      setSettingsMessage(null);
      await saveSettings({ openaiApiKey });
      setSettingsMessage({ type: 'success', text: 'OpenAI API Key 已儲存' });
      setTimeout(() => setSettingsMessage(null), 3000);
    } catch (error: any) {
      setSettingsMessage({ type: 'error', text: error.message || '儲存失敗' });
    }
  };

  // 載入 Notion Databases
  const loadNotionDatabases = async () => {
    try {
      setIsLoadingDatabases(true);
      setSettingsMessage(null);

      const response = await chrome.runtime.sendMessage({
        type: 'GET_NOTION_DATABASES',
        apiKey: notionApiKey
      });

      if (response.success && response.databases) {
        setDatabases(response.databases);
        await saveSettings({ notionApiKey });
        setSettingsMessage({ type: 'success', text: `找到 ${response.databases.length} 個 Databases` });
      } else {
        throw new Error(response.error || '載入失敗');
      }
    } catch (error: any) {
      setSettingsMessage({ type: 'error', text: error.message || '載入 Databases 失敗' });
    } finally {
      setIsLoadingDatabases(false);
    }
  };

  // 儲存 Notion Database ID
  const saveNotionDatabase = async (databaseId: string) => {
    try {
      setNotionDatabaseId(databaseId);
      await saveSettings({ notionDatabaseId: databaseId });
      setSettingsMessage({ type: 'success', text: 'Notion Database 已儲存' });
      setTimeout(() => setSettingsMessage(null), 3000);
    } catch (error: any) {
      setSettingsMessage({ type: 'error', text: error.message || '儲存失敗' });
    }
  };

  // 儲存 Slack 設定
  const saveSlackSettings = async () => {
    try {
      setSettingsMessage(null);
      await saveSettings({ slack: slackSettings });
      setSettingsMessage({ type: 'success', text: 'Slack 設定已儲存' });
      setTimeout(() => setSettingsMessage(null), 3000);
    } catch (error: any) {
      setSettingsMessage({ type: 'error', text: error.message || '儲存失敗' });
    }
  };

  // 測試 Slack 連接
  const testSlackConnection = async () => {
    try {
      setIsTestingSlack(true);
      setSettingsMessage(null);

      // 透過 background 測試 Slack 連接（避免 CORS 問題）
      const response = await chrome.runtime.sendMessage({
        type: 'TEST_SLACK_CONNECTION',
        payload: slackSettings
      });

      if (response.success) {
        setSettingsMessage({ type: 'success', text: response.message });
      } else {
        setSettingsMessage({ type: 'error', text: response.message });
      }
    } catch (error: any) {
      setSettingsMessage({ type: 'error', text: error.message || '測試連接失敗' });
    } finally {
      setIsTestingSlack(false);
    }
  };

  // 儲存翻譯設定
  const saveTranslationSettings = async () => {
    try {
      setSettingsMessage(null);
      await saveSettings({ translation: translationSettings });
      setSettingsMessage({ type: 'success', text: '翻譯設定已儲存' });
      setTimeout(() => setSettingsMessage(null), 3000);
    } catch (error: any) {
      setSettingsMessage({ type: 'error', text: error.message || '儲存失敗' });
    }
  };

  // 轉錄單個分段（直接在 SidePanel 呼叫 API）
  const transcribeSegment = async (blob: Blob, segmentIndex: number) => {
    try {
      console.log(`開始轉錄分段 ${segmentIndex}，大小:`, (blob.size / 1024 / 1024).toFixed(2), 'MB');

      // 獲取 API Key
      const settings = await getSettings();
      if (!settings.openaiApiKey) {
        throw new Error('未設定 OpenAI API Key');
      }

      // 初始化 Whisper 服務
      whisperService.initialize(settings.openaiApiKey);

      // 直接在 SidePanel 呼叫 Whisper API
      const transcriptionResult = await whisperService.transcribeAudio(blob);

      // 繁體中文轉換
      const traditionalText = toTraditionalChinese(transcriptionResult.text);

      // 更新分段狀態：轉錄成功
      setSegments(prev => prev.map((seg, idx) =>
        idx === segmentIndex
          ? { ...seg, isTranscribing: false, transcription: traditionalText }
          : seg
      ));
      console.log(`分段 ${segmentIndex} 轉錄完成`);
    } catch (error: any) {
      console.error(`分段 ${segmentIndex} 轉錄失敗:`, error);
      // 更新分段狀態：轉錄失敗
      setSegments(prev => prev.map((seg, idx) =>
        idx === segmentIndex
          ? { ...seg, isTranscribing: false, transcriptionError: error.message }
          : seg
      ));
    }
  };

  // 開始計時器
  const startTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    timerRef.current = setInterval(() => {
      setDuration(prev => prev + 1000);
    }, 1000);
  };

  // 停止計時器
  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  // 開始錄製
  const handleStartRecording = async () => {
    try {
      // 清空所有狀態，準備新的錄製
      setError(null);
      setDuration(0);
      setSegments([]);
      audioSegmentsRef.current = [];
      setTranscriptionResult(null); // 清空舊的轉錄結果
      setTranscriptionProgress(null); // 清空轉錄進度
      setIsSaving(false); // 重置保存狀態

      console.log('SidePanel: 準備打開分頁選擇對話框...');

      // 使用 getDisplayMedia API 讓用戶選擇要分享的分頁
      // 這會顯示 Chrome 原生的分享選擇器
      console.log('SidePanel: 正在請求螢幕分享（會彈出選擇對話框）...');
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'browser' // 偏好顯示瀏覽器分頁選項
        } as any,
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 16000
        } as any
      });

      console.log('SidePanel: 成功獲取分享串流');

      // 從 displayStream 獲取音訊軌道
      const audioTracks = displayStream.getAudioTracks();
      if (audioTracks.length === 0) {
        // 停止視訊軌道
        displayStream.getVideoTracks().forEach(track => track.stop());
        throw new Error('所選分頁沒有音訊，請確保選擇了有聲音的分頁並勾選「分享音訊」');
      }

      // 創建只包含音訊的 MediaStream
      const audioStream = new MediaStream(audioTracks);

      // 停止視訊軌道（我們不需要視訊）
      displayStream.getVideoTracks().forEach(track => track.stop());

      console.log('SidePanel: 準備初始化音訊錄製器...');

      // 創建並初始化 AudioRecorder
      audioRecorderRef.current = new AudioRecorder();
      await audioRecorderRef.current.initialize(audioStream);

      // 設定分段完成回調
      audioRecorderRef.current.setOnSegmentComplete((blob, duration) => {
        console.log('音訊分段完成:', duration, 'ms', 'size:', blob.size);

        // 儲存分段
        const segmentIndex = audioSegmentsRef.current.length;
        audioSegmentsRef.current.push(blob);

        // 更新 UI
        const newSegment: AudioSegmentInfo = {
          index: segmentIndex,
          duration,
          size: blob.size,
          timestamp: Date.now(),
          isTranscribing: true // 標記為轉錄中
        };

        setSegments(prev => [...prev, newSegment]);

        // 自動開始轉錄此分段
        transcribeSegment(blob, segmentIndex);
      });

      // 設定錯誤回調
      audioRecorderRef.current.setOnError((error) => {
        console.error('錄製錯誤:', error);
        setError(error.message);
        setIsRecording(false);
        stopTimer();
      });

      // 開始錄製
      audioRecorderRef.current.start();
      setIsRecording(true);
      setIsPaused(false);
      startTimer();

      console.log('SidePanel: 開始錄製');
    } catch (error: any) {
      console.error('開始錄製失敗:', error);

      // 處理用戶取消選擇的情況
      if (error.name === 'NotAllowedError') {
        setError('已取消分享或未授權');
      } else if (error.name === 'NotFoundError') {
        setError('未找到可用的分享源');
      } else {
        setError(error.message || '開始錄製失敗，請確認已勾選「分享音訊」');
      }
    }
  };

  // 停止錄製
  const handleStopRecording = async () => {
    try {
      if (!audioRecorderRef.current) {
        throw new Error('錄製器未初始化');
      }

      // 停止錄製
      audioRecorderRef.current.stop();
      audioRecorderRef.current.cleanup();

      setIsRecording(false);
      setIsPaused(false);
      stopTimer();

      console.log(`錄製已停止，共 ${audioSegmentsRef.current.length} 個分段`);
    } catch (error: any) {
      console.error('停止錄製失敗:', error);
      setError(error.message || '停止錄製失敗');
    }
  };

  // 暫停錄製
  const handlePauseRecording = async () => {
    try {
      if (audioRecorderRef.current) {
        audioRecorderRef.current.pause();
        setIsPaused(true);
        stopTimer();
        console.log('錄製已暫停');
      }
    } catch (error) {
      console.error('暫停錄製失敗:', error);
    }
  };

  // 恢復錄製
  const handleResumeRecording = async () => {
    try {
      if (audioRecorderRef.current) {
        audioRecorderRef.current.resume();
        setIsPaused(false);
        startTimer();
        console.log('錄製已恢復');
      }
    } catch (error) {
      console.error('恢復錄製失敗:', error);
    }
  };

  // 生成最終摘要
  const handleStartTranscription = async () => {
    // 檢查是否所有分段都已轉錄完成
    const allTranscribed = segments.every(seg => seg.transcription);
    const hasUnfinished = segments.some(seg => seg.isTranscribing);

    if (segments.length === 0) {
      alert('沒有可用的分段');
      return;
    }

    if (hasUnfinished) {
      alert('還有分段正在轉錄中，請稍候...');
      return;
    }

    if (!allTranscribed) {
      alert('部分分段轉錄失敗，無法生成完整摘要');
      return;
    }

    setIsSaving(true);
    setError(null);
    setTranscriptionProgress({
      stage: 'summarizing',
      current: 0,
      total: 1,
      percentage: 50,
      message: '正在生成會議摘要...'
    });

    try {
      console.log('SidePanel: 開始生成最終摘要...');

      // 合併所有分段的轉錄結果
      const fullTranscript = segments
        .map(seg => seg.transcription)
        .join('\n\n');

      // 呼叫 background 生成摘要
      const response = await chrome.runtime.sendMessage({
        type: 'GENERATE_FINAL_SUMMARY',
        fullTranscript: fullTranscript,
        totalDuration: segments.reduce((sum, seg) => sum + seg.duration, 0)
      });

      console.log('收到 GENERATE_FINAL_SUMMARY 回應:', response);

      if (response && response.success && response.result) {
        console.log('設置轉錄結果:', response.result);
        setTranscriptionResult(response.result);
        console.log('清除轉錄進度');
        setTranscriptionProgress(null);
        console.log('設置 isSaving 為 false');
        setIsSaving(false);
        console.log('最終摘要生成完成');
      } else {
        throw new Error(response?.error || '生成摘要失敗');
      }
    } catch (error: any) {
      console.error('生成摘要失敗:', error);
      setError(error.message || '生成摘要失敗');
      setIsSaving(false);
      setTranscriptionProgress(null);
    }
  };

  // 儲存至 Notion
  const handleSaveToNotion = async () => {
    if (!transcriptionResult) {
      alert('尚未完成轉錄');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'SAVE_TO_NOTION',
        payload: {
          result: transcriptionResult,
          title: `Google Meet 會議記錄 - ${new Date().toLocaleString('zh-TW')}`,
        }
      });

      if (response.success) {
        // 成功後的處理會由 background 的通知顯示
        console.log('儲存至 Notion 成功');
      } else {
        throw new Error(response.error || '儲存失敗');
      }
    } catch (error: any) {
      console.error('儲存失敗:', error);
      setError(error.message || '儲存失敗');
    } finally {
      setIsSaving(false);
    }
  };

  // 發送到 Slack
  const handleSendToSlack = async () => {
    if (!transcriptionResult) {
      alert('尚未完成轉錄');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'SEND_TO_SLACK',
        payload: {
          result: transcriptionResult,
          title: `會議記錄 - ${new Date().toLocaleString('zh-TW')}`,
        }
      });

      if (response.success) {
        console.log('發送至 Slack 成功');
      } else {
        throw new Error(response.error || '發送失敗');
      }
    } catch (error: any) {
      console.error('發送失敗:', error);
      setError(error.message || '發送失敗');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      background: '#f9f9f9'
    }}>
      {/* Header with Tabs */}
      <div style={{
        background: 'white',
        borderBottom: '1px solid #e0e0e0'
      }}>
        {/* Tab Navigation */}
        <div style={{
          display: 'flex',
          gap: '0'
        }}>
          <button
            onClick={() => setCurrentTab('recording')}
            style={{
              flex: 1,
              padding: '12px',
              background: currentTab === 'recording' ? 'white' : '#f5f5f5',
              color: currentTab === 'recording' ? '#4285f4' : '#666',
              border: 'none',
              borderBottom: currentTab === 'recording' ? '2px solid #4285f4' : '2px solid transparent',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: currentTab === 'recording' ? '600' : '400',
              transition: 'all 0.2s',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <Mic size={16} />
            錄製
          </button>
          <button
            onClick={() => setCurrentTab('settings')}
            style={{
              flex: 1,
              padding: '12px',
              background: currentTab === 'settings' ? 'white' : '#f5f5f5',
              color: currentTab === 'settings' ? '#4285f4' : '#666',
              border: 'none',
              borderBottom: currentTab === 'settings' ? '2px solid #4285f4' : '2px solid transparent',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: currentTab === 'settings' ? '600' : '400',
              transition: 'all 0.2s',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <Settings size={16} />
            設定
          </button>
        </div>

        {/* Recording Status (only show in recording tab) */}
        {currentTab === 'recording' && (
          <div style={{
            padding: '12px 20px',
            background: '#fafafa',
            borderBottom: '1px solid #e0e0e0',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}>
            <span style={{
              display: 'inline-block',
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: isRecording && !isPaused ? '#ea4335' : '#ccc',
              animation: isRecording && !isPaused ? 'pulse 1.5s infinite' : 'none'
            }} />
            <p style={{ margin: 0, fontSize: '13px', color: '#666' }}>
              {isRecording && !isPaused && '錄製中'}
              {isPaused && '已暫停'}
              {!isRecording && '未錄製'}
            </p>
          </div>
        )}
      </div>

      {/* Recording Tab Content */}
      {currentTab === 'recording' && (
        <>
          {/* 錄製時長 */}
          {isRecording && (
            <div style={{
              padding: '15px 20px',
              background: 'white',
              borderBottom: '1px solid #e0e0e0',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#333', fontFamily: 'monospace' }}>
                {formatTimestamp(duration)}
              </div>
              <div style={{ fontSize: '11px', color: '#999', marginTop: '5px' }}>
                已錄製時長
              </div>
            </div>
          )}

          {/* 提示訊息 */}
          {!isRecording && !openaiApiKey && (
            <div style={{
              padding: '15px 20px',
              background: '#fff3cd',
              borderBottom: '1px solid #ffc107'
            }}>
              <div style={{ fontSize: '13px', color: '#856404', marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={16} />
                尚未設定 OpenAI API Key
              </div>
              <div style={{ fontSize: '12px', color: '#856404' }}>
                請先到設定頁面設定 API Key
              </div>
            </div>
          )}

          {!isRecording && openaiApiKey && (
            <div style={{
              padding: '15px 20px',
              background: '#e3f2fd',
              borderBottom: '1px solid #90caf9'
            }}>
              <div style={{ fontSize: '13px', color: '#1976d2', marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Lightbulb size={16} />
                點擊「開始記錄」後會彈出分頁選擇對話框
              </div>
              <div style={{ fontSize: '12px', color: '#1565c0' }}>
                請選擇要錄製的分頁（會議、影片、音樂、直播等任何有音訊的網頁），並勾選「分享音訊」
              </div>
            </div>
          )}

          {/* Advertisement Banner */}
          {!isRecording && (
            <div style={{
              padding: '15px 20px',
              background: 'white',
              borderBottom: '1px solid #e0e0e0'
            }}>
              <div style={{
                background: '#f8f9fa',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid #e0e0e0',
                textAlign: 'center'
              }}>
                <div style={{
                  fontSize: '9px',
                  color: '#999',
                  marginBottom: '8px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px'
                }}>
                  廣告 · Advertisement
                </div>
                {/*
                  AdSense 廣告代碼放這裡
                  推薦尺寸：300x250 (中矩形) 或 728x90 (橫幅)

                  範例：
                  <ins className="adsbygoogle"
                       style={{ display: 'block' }}
                       data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
                       data-ad-slot="XXXXXXXXXX"
                       data-ad-format="auto"
                       data-full-width-responsive="true"></ins>
                */}
                <div id="ad-banner" style={{
                  minHeight: '100px',
                  background: 'white',
                  border: '1px dashed #ddd',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#999',
                  fontSize: '12px'
                }}>
                  廣告位置 (300x250)
                </div>
              </div>
            </div>
          )}

          {/* Control Buttons */}
          <div style={{
            padding: '15px 20px',
            background: 'white',
            borderBottom: '1px solid #e0e0e0'
          }}>
            {!isRecording ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* 開始記錄按鈕 */}
                <button
                  onClick={handleStartRecording}
                  disabled={!openaiApiKey}
                  style={{
                    width: '100%',
                    padding: '14px',
                    background: openaiApiKey ? '#34a853' : '#ccc',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: openaiApiKey ? 'pointer' : 'not-allowed',
                    fontSize: '15px',
                    fontWeight: '600',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                  }}
                >
                  <Mic size={18} />
                  開始記錄
                </button>

                {/* 停止後的轉錄按鈕 */}
                {segments.length > 0 && !transcriptionResult && (
                  <button
                    onClick={handleStartTranscription}
                    disabled={isSaving}
                    style={{
                      width: '100%',
                      padding: '12px',
                      background: isSaving ? '#ccc' : '#4285f4',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: isSaving ? 'not-allowed' : 'pointer',
                      fontSize: '14px',
                      fontWeight: '500',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px'
                    }}
                  >
                    {isSaving ? (
                      <>處理中...</>
                    ) : (
                      <>
                        <FileText size={16} />
                        開始轉錄
                      </>
                    )}
                  </button>
                )}

                {/* 儲存至 Notion 和發送到 Slack 按鈕 */}
                {transcriptionResult && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <button
                      onClick={handleSaveToNotion}
                      disabled={isSaving}
                      style={{
                        width: '100%',
                        padding: '12px',
                        background: isSaving ? '#ccc' : '#34a853',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: isSaving ? 'not-allowed' : 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px'
                      }}
                    >
                      {isSaving ? (
                        <>處理中...</>
                      ) : (
                        <>
                          <Save size={16} />
                          儲存至 Notion
                        </>
                      )}
                    </button>

                    <button
                      onClick={handleSendToSlack}
                      disabled={isSaving}
                      style={{
                        width: '100%',
                        padding: '12px',
                        background: isSaving ? '#ccc' : '#611f69',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: isSaving ? 'not-allowed' : 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px'
                      }}
                    >
                      {isSaving ? (
                        <>處理中...</>
                      ) : (
                        <>
                          <MessageSquare size={16} />
                          發送至 Slack
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {!isPaused ? (
                    <button
                      onClick={handlePauseRecording}
                      style={{
                        flex: 1,
                        padding: '12px',
                        background: '#fbbc04',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px'
                      }}
                    >
                      <Pause size={16} />
                      暫停
                    </button>
                  ) : (
                    <button
                      onClick={handleResumeRecording}
                      style={{
                        flex: 1,
                        padding: '12px',
                        background: '#34a853',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px'
                      }}
                    >
                      <Play size={16} />
                      繼續
                    </button>
                  )}

                  <button
                    onClick={handleStopRecording}
                    style={{
                      flex: 1,
                      padding: '12px',
                      background: '#ea4335',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: '500',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px'
                    }}
                  >
                    <Square size={16} />
                    停止
                  </button>
                </div>
              </div>
            )}
          </div>
          {/* Error Message */}
          {error && (
            <div style={{
              padding: '12px 20px',
              background: '#fff3cd',
              borderBottom: '1px solid #ffc107',
              fontSize: '13px',
              color: '#856404',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <AlertTriangle size={16} />
              {error}
            </div>
          )}

          {/* Content Area */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px'
          }}>
            {/* 轉錄進度顯示 */}
            {transcriptionProgress && (
              <div>
            <h3 style={{ fontSize: '14px', color: '#666', marginBottom: '15px' }}>
              轉錄進度
            </h3>
            <div style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
            }}>
              {/* 進度條 */}
              <div style={{
                width: '100%',
                height: '8px',
                background: '#e0e0e0',
                borderRadius: '4px',
                overflow: 'hidden',
                marginBottom: '15px'
              }}>
                <div style={{
                  width: `${transcriptionProgress.percentage}%`,
                  height: '100%',
                  background: '#4285f4',
                  transition: 'width 0.3s ease'
                }} />
              </div>

              {/* 進度文字 */}
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '16px', fontWeight: '500', color: '#333', marginBottom: '8px' }}>
                  {transcriptionProgress.percentage}%
                </div>
                <div style={{ fontSize: '13px', color: '#666' }}>
                  {transcriptionProgress.message}
                </div>
                {transcriptionProgress.stage === 'transcribing' && (
                  <div style={{ fontSize: '12px', color: '#999', marginTop: '8px' }}>
                    第 {transcriptionProgress.current} / {transcriptionProgress.total} 段
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 轉錄結果顯示 */}
        {transcriptionResult && !transcriptionProgress && (
          <div>
            <h3 style={{ fontSize: '14px', color: '#666', marginBottom: '15px' }}>
              轉錄結果
            </h3>

            {/* 成本估算 */}
            {transcriptionResult.cost && (
              <div style={{
                background: '#f0f8ff',
                padding: '12px 15px',
                borderRadius: '6px',
                marginBottom: '15px',
                border: '1px solid #b3d9ff'
              }}>
                <div style={{ fontSize: '12px', color: '#666', marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <DollarSign size={14} />
                  預估成本
                </div>
                <div style={{ fontSize: '13px', color: '#333' }}>
                  Whisper: ${transcriptionResult.cost.whisper.toFixed(4)} +
                  GPT: ${transcriptionResult.cost.gpt.toFixed(4)}
                  {transcriptionResult.cost.translation ? ` + 翻譯: $${transcriptionResult.cost.translation.toFixed(4)}` : ''} =
                  <strong> ${transcriptionResult.cost.total.toFixed(4)}</strong>
                </div>
              </div>
            )}

            {/* 語言資訊 */}
            {transcriptionResult.sourceLanguage && transcriptionResult.targetLanguage && (
              <div style={{
                background: '#e8f5e9',
                padding: '12px 15px',
                borderRadius: '6px',
                marginBottom: '15px',
                border: '1px solid #a5d6a7'
              }}>
                <div style={{ fontSize: '12px', color: '#666', marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Languages size={14} />
                  語言設定
                </div>
                <div style={{ fontSize: '13px', color: '#333' }}>
                  {transcriptionResult.sourceLanguage} → {transcriptionResult.targetLanguage}
                </div>
              </div>
            )}

            {/* 會議大綱 */}
            {transcriptionResult.summary?.outline && transcriptionResult.summary.outline.length > 0 && (
              <div style={{
                background: 'white',
                padding: '15px',
                borderRadius: '8px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                marginBottom: '15px'
              }}>
                <h4 style={{ fontSize: '13px', color: '#666', marginBottom: '10px', marginTop: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <List size={14} />
                  會議大綱
                </h4>
                <ol style={{ margin: 0, paddingLeft: '20px' }}>
                  {transcriptionResult.summary.outline.map((item, index) => (
                    <li key={index} style={{ fontSize: '13px', color: '#333', lineHeight: '1.6', marginBottom: '10px' }}>
                      <strong>{item.title}</strong>
                      {item.description && (
                        <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
                          {item.description}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* 摘要 */}
            {transcriptionResult.summary && (
              <div style={{
                background: 'white',
                padding: '15px',
                borderRadius: '8px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                marginBottom: '15px'
              }}>
                <h4 style={{ fontSize: '13px', color: '#666', marginBottom: '10px', marginTop: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <FileText size={14} />
                  會議摘要
                </h4>
                <p style={{ fontSize: '13px', color: '#333', lineHeight: '1.6', margin: 0, whiteSpace: 'pre-wrap' }}>
                  {transcriptionResult.summary.brief}
                </p>
                {transcriptionResult.summary.briefTranslated && (
                  <>
                    <div style={{ height: '1px', background: '#e0e0e0', margin: '12px 0' }} />
                    <div style={{ fontSize: '11px', color: '#999', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Languages size={12} />
                      翻譯版本
                    </div>
                    <p style={{ fontSize: '13px', color: '#555', lineHeight: '1.6', margin: 0, whiteSpace: 'pre-wrap' }}>
                      {transcriptionResult.summary.briefTranslated}
                    </p>
                  </>
                )}
              </div>
            )}

            {/* 關鍵重點 */}
            {transcriptionResult.summary?.keyPoints && transcriptionResult.summary.keyPoints.length > 0 && (
              <div style={{
                background: 'white',
                padding: '15px',
                borderRadius: '8px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                marginBottom: '15px'
              }}>
                <h4 style={{ fontSize: '13px', color: '#666', marginBottom: '10px', marginTop: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Key size={14} />
                  關鍵重點
                </h4>
                <ul style={{ margin: 0, paddingLeft: '20px' }}>
                  {transcriptionResult.summary.keyPoints.map((point, index) => (
                    <li key={index} style={{ fontSize: '13px', color: '#333', lineHeight: '1.6', marginBottom: '8px' }}>
                      {point}
                      {transcriptionResult.summary?.keyPointsTranslated && transcriptionResult.summary.keyPointsTranslated[index] && (
                        <div style={{ fontSize: '12px', color: '#666', marginTop: '4px', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Languages size={12} />
                          {transcriptionResult.summary.keyPointsTranslated[index]}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 行動項目 */}
            {transcriptionResult.summary?.actionItems && transcriptionResult.summary.actionItems.length > 0 && (
              <div style={{
                background: 'white',
                padding: '15px',
                borderRadius: '8px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                marginBottom: '15px'
              }}>
                <h4 style={{ fontSize: '13px', color: '#666', marginBottom: '10px', marginTop: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckSquare size={14} />
                  行動項目
                </h4>
                <ul style={{ margin: 0, paddingLeft: '20px' }}>
                  {transcriptionResult.summary.actionItems.map((item, index) => (
                    <li key={index} style={{ fontSize: '13px', color: '#333', lineHeight: '1.6', marginBottom: '8px' }}>
                      {item}
                      {transcriptionResult.summary?.actionItemsTranslated && transcriptionResult.summary.actionItemsTranslated[index] && (
                        <div style={{ fontSize: '12px', color: '#666', marginTop: '4px', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Languages size={12} />
                          {transcriptionResult.summary.actionItemsTranslated[index]}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 完整逐字稿 */}
            <div style={{
              background: 'white',
              padding: '15px',
              borderRadius: '8px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
            }}>
              <h4 style={{ fontSize: '13px', color: '#666', marginBottom: '10px', marginTop: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <FileText size={14} />
                完整逐字稿
              </h4>
              <div style={{
                fontSize: '12px',
                color: '#333',
                lineHeight: '1.8',
                maxHeight: '300px',
                overflowY: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word'
              }}>
                {transcriptionResult.fullTranscript}
              </div>
              {transcriptionResult.translatedTranscript && (
                <>
                  <div style={{ height: '1px', background: '#e0e0e0', margin: '12px 0' }} />
                  <div style={{ fontSize: '11px', color: '#999', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Languages size={12} />
                    翻譯版本
                  </div>
                  <div style={{
                    fontSize: '12px',
                    color: '#555',
                    lineHeight: '1.8',
                    maxHeight: '300px',
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word'
                  }}>
                    {transcriptionResult.translatedTranscript}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* 初始狀態或音訊分段列表 */}
        {!transcriptionProgress && !transcriptionResult && (
          <>
            {segments.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '40px 20px',
                color: '#999'
              }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '15px' }}>
                  <Mic size={48} strokeWidth={1.5} />
                </div>
                <p style={{ fontSize: '14px', margin: 0 }}>
                  {isRecording ? '正在錄製音訊...' : '點擊「開始記錄」開始會議記錄'}
                </p>
                {isRecording && (
                  <p style={{ fontSize: '12px', color: '#ccc', marginTop: '10px' }}>
                    音訊每 1 分鐘自動分段並轉錄
                  </p>
                )}
              </div>
            ) : (
              <div>
                <h3 style={{ fontSize: '14px', color: '#666', marginBottom: '15px' }}>
                  即時轉錄 ({segments.length} 個分段)
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  {segments.map((segment) => (
                    <div
                      key={segment.index}
                      style={{
                        background: 'white',
                        padding: '15px',
                        borderRadius: '8px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                        border: segment.isTranscribing ? '1px solid #4285f4' : '1px solid #e0e0e0'
                      }}
                    >
                      {/* 分段標題 */}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '10px',
                        paddingBottom: '10px',
                        borderBottom: '1px solid #f0f0f0'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <FileText size={14} />
                          <span style={{ fontSize: '13px', fontWeight: '600', color: '#333' }}>
                            分段 {segment.index + 1}
                          </span>
                          <span style={{ fontSize: '11px', color: '#999', marginLeft: '10px' }}>
                            {formatTimestamp(segment.duration)}
                          </span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#999' }}>
                          {(segment.size / 1024 / 1024).toFixed(2)} MB
                        </div>
                      </div>

                      {/* 轉錄狀態 */}
                      {segment.isTranscribing && (
                        <div style={{
                          padding: '10px',
                          background: '#e3f2fd',
                          borderRadius: '4px',
                          fontSize: '12px',
                          color: '#1976d2',
                          marginBottom: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          <Clock size={14} className="animate-spin" />
                          <span>轉錄中...</span>
                        </div>
                      )}

                      {/* 轉錄錯誤 */}
                      {segment.transcriptionError && (
                        <div style={{
                          padding: '10px',
                          background: '#fff3cd',
                          borderRadius: '4px',
                          fontSize: '12px',
                          color: '#856404',
                          marginBottom: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          <AlertTriangle size={14} />
                          轉錄失敗: {segment.transcriptionError}
                        </div>
                      )}

                      {/* 轉錄結果 */}
                      {segment.transcription && (
                        <div>
                          <div style={{
                            fontSize: '12px',
                            color: '#34a853',
                            marginBottom: '8px',
                            fontWeight: '500',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}>
                            <CheckSquare size={14} />
                            轉錄完成
                          </div>
                          <div style={{
                            fontSize: '13px',
                            color: '#333',
                            lineHeight: '1.8',
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                            background: '#f9f9f9',
                            padding: '12px',
                            borderRadius: '4px',
                            maxHeight: '200px',
                            overflowY: 'auto'
                          }}>
                            {segment.transcription}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
          </div>
        </>
      )}

      {/* Settings Tab Content */}
      {currentTab === 'settings' && (
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px'
        }}>
          {/* OpenAI API Key */}
          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
            marginBottom: '20px'
          }}>
            <h3 style={{ fontSize: '14px', color: '#333', marginTop: 0, marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Key size={16} />
              OpenAI API Key
            </h3>
            <input
              type="password"
              value={openaiApiKey}
              onChange={(e) => setOpenaiApiKey(e.target.value)}
              placeholder="sk-..."
              style={{
                width: '100%',
                padding: '12px',
                border: '1px solid #ddd',
                borderRadius: '6px',
                fontSize: '13px',
                marginBottom: '10px',
                boxSizing: 'border-box'
              }}
            />
            <button
              onClick={saveOpenAIKey}
              style={{
                width: '100%',
                padding: '12px',
                background: '#4285f4',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
              }}
            >
              <Save size={16} />
              儲存 API Key
            </button>
            <div style={{ fontSize: '12px', color: '#666', marginTop: '10px' }}>
              用於 Whisper 轉錄和 GPT 摘要生成
            </div>
          </div>

          {/* Notion Integration */}
          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
            marginBottom: '20px'
          }}>
            <h3 style={{ fontSize: '14px', color: '#333', marginTop: 0, marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Book size={16} />
              Notion 整合 (選填)
            </h3>

            <div style={{ marginBottom: '15px' }}>
              <label style={{ fontSize: '13px', color: '#666', display: 'block', marginBottom: '8px' }}>
                Notion API Key
              </label>
              <input
                type="password"
                value={notionApiKey}
                onChange={(e) => setNotionApiKey(e.target.value)}
                placeholder="secret_..."
                style={{
                  width: '100%',
                  padding: '12px',
                  border: '1px solid #ddd',
                  borderRadius: '6px',
                  fontSize: '13px',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <button
              onClick={loadNotionDatabases}
              disabled={!notionApiKey || isLoadingDatabases}
              style={{
                width: '100%',
                padding: '12px',
                background: notionApiKey && !isLoadingDatabases ? '#34a853' : '#ccc',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: notionApiKey && !isLoadingDatabases ? 'pointer' : 'not-allowed',
                fontSize: '14px',
                fontWeight: '500',
                marginBottom: '15px'
              }}
            >
              {isLoadingDatabases ? '載入中...' : (
                <>
                  <RefreshCw size={14} style={{ marginRight: '6px' }} />
                  載入 Databases
                </>
              )}
            </button>

            {databases.length > 0 && (
              <div>
                <label style={{ fontSize: '13px', color: '#666', display: 'block', marginBottom: '8px' }}>
                  選擇 Database
                </label>
                <select
                  value={notionDatabaseId}
                  onChange={(e) => saveNotionDatabase(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px',
                    border: '1px solid #ddd',
                    borderRadius: '6px',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                >
                  <option value="">請選擇...</option>
                  {databases.map(db => (
                    <option key={db.id} value={db.id}>{db.title}</option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ fontSize: '12px', color: '#666', marginTop: '15px' }}>
              設定後可將會議記錄直接儲存至 Notion
            </div>
          </div>

          {/* Slack Integration */}
          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
            marginBottom: '20px'
          }}>
            <h3 style={{ fontSize: '14px', color: '#333', marginTop: 0, marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageSquare size={16} />
              Slack 整合 (選填)
            </h3>

            {/* 啟用 Slack */}
            <div style={{ marginBottom: '15px' }}>
              <label style={{
                fontSize: '13px',
                color: '#666',
                display: 'flex',
                alignItems: 'center',
                cursor: 'pointer'
              }}>
                <input
                  type="checkbox"
                  checked={slackSettings.enabled}
                  onChange={(e) => setSlackSettings({ ...slackSettings, enabled: e.target.checked })}
                  style={{ marginRight: '8px' }}
                />
                啟用 Slack 通知
              </label>
            </div>

            {slackSettings.enabled && (
              <>
                {/* 驗證方式 */}
                <div style={{ marginBottom: '15px' }}>
                  <label style={{ fontSize: '13px', color: '#666', display: 'block', marginBottom: '8px' }}>
                    驗證方式
                  </label>
                  <select
                    value={slackSettings.authMethod}
                    onChange={(e) => setSlackSettings({
                      ...slackSettings,
                      authMethod: e.target.value as 'webhook' | 'bot'
                    })}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #ddd',
                      borderRadius: '6px',
                      fontSize: '13px',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="webhook">Webhook URL (推薦)</option>
                    <option value="bot">Bot Token</option>
                  </select>
                </div>

                {/* Webhook URL */}
                {slackSettings.authMethod === 'webhook' && (
                  <div style={{ marginBottom: '15px' }}>
                    <label style={{ fontSize: '13px', color: '#666', display: 'block', marginBottom: '8px' }}>
                      Webhook URL
                    </label>
                    <input
                      type="password"
                      value={slackSettings.webhookUrl || ''}
                      onChange={(e) => setSlackSettings({
                        ...slackSettings,
                        webhookUrl: e.target.value
                      })}
                      placeholder="https://hooks.slack.com/services/..."
                      style={{
                        width: '100%',
                        padding: '12px',
                        border: '1px solid #ddd',
                        borderRadius: '6px',
                        fontSize: '13px',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                )}

                {/* Bot Token */}
                {slackSettings.authMethod === 'bot' && (
                  <>
                    <div style={{ marginBottom: '15px' }}>
                      <label style={{ fontSize: '13px', color: '#666', display: 'block', marginBottom: '8px' }}>
                        Bot Token
                      </label>
                      <input
                        type="password"
                        value={slackSettings.botToken || ''}
                        onChange={(e) => setSlackSettings({
                          ...slackSettings,
                          botToken: e.target.value
                        })}
                        placeholder="xoxb-..."
                        style={{
                          width: '100%',
                          padding: '12px',
                          border: '1px solid #ddd',
                          borderRadius: '6px',
                          fontSize: '13px',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    <div style={{ marginBottom: '15px' }}>
                      <label style={{ fontSize: '13px', color: '#666', display: 'block', marginBottom: '8px' }}>
                        頻道 ID
                      </label>
                      <input
                        type="text"
                        value={slackSettings.channel || ''}
                        onChange={(e) => setSlackSettings({
                          ...slackSettings,
                          channel: e.target.value
                        })}
                        placeholder="C1234567890"
                        style={{
                          width: '100%',
                          padding: '12px',
                          border: '1px solid #ddd',
                          borderRadius: '6px',
                          fontSize: '13px',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  </>
                )}

                {/* 按鈕區 */}
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    onClick={saveSlackSettings}
                    style={{
                      flex: 1,
                      padding: '12px',
                      background: '#4285f4',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: '500',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    <Save size={16} />
                    儲存設定
                  </button>
                  <button
                    onClick={testSlackConnection}
                    disabled={isTestingSlack}
                    style={{
                      flex: 1,
                      padding: '12px',
                      background: isTestingSlack ? '#ccc' : '#34a853',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: isTestingSlack ? 'not-allowed' : 'pointer',
                      fontSize: '14px',
                      fontWeight: '500'
                    }}
                  >
                    {isTestingSlack ? '測試中...' : (
                      <>
                        <FlaskConical size={14} style={{ marginRight: '6px' }} />
                        測試連接
                      </>
                    )}
                  </button>
                </div>
              </>
            )}

            <div style={{ fontSize: '12px', color: '#666', marginTop: '15px' }}>
              轉錄完成後可自動發送結果到 Slack 頻道
            </div>
          </div>

          {/* Translation Settings */}
          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 2px 6px rgba(0,0,0,0.1)'
          }}>
            <h3 style={{ fontSize: '14px', color: '#333', marginTop: 0, marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Languages size={16} />
              翻譯設定 (選填)
            </h3>

            {/* 啟用翻譯 */}
            <div style={{ marginBottom: '15px' }}>
              <label style={{
                fontSize: '13px',
                color: '#666',
                display: 'flex',
                alignItems: 'center',
                cursor: 'pointer'
              }}>
                <input
                  type="checkbox"
                  checked={translationSettings.enabled}
                  onChange={(e) => setTranslationSettings({
                    ...translationSettings,
                    enabled: e.target.checked
                  })}
                  style={{ marginRight: '8px' }}
                />
                啟用翻譯功能
              </label>
            </div>

            {translationSettings.enabled && (
              <>
                {/* 原始語言 */}
                <div style={{ marginBottom: '15px' }}>
                  <label style={{ fontSize: '13px', color: '#666', display: 'block', marginBottom: '8px' }}>
                    原始語言
                  </label>
                  <select
                    value={translationSettings.sourceLanguage}
                    onChange={(e) => setTranslationSettings({
                      ...translationSettings,
                      sourceLanguage: e.target.value as Language
                    })}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #ddd',
                      borderRadius: '6px',
                      fontSize: '13px',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="zh-TW">繁體中文</option>
                    <option value="en">English</option>
                    <option value="ja">日本語</option>
                    <option value="ko">한국어</option>
                  </select>
                </div>

                {/* 目標語言 */}
                <div style={{ marginBottom: '15px' }}>
                  <label style={{ fontSize: '13px', color: '#666', display: 'block', marginBottom: '8px' }}>
                    目標語言
                  </label>
                  <select
                    value={translationSettings.targetLanguage}
                    onChange={(e) => setTranslationSettings({
                      ...translationSettings,
                      targetLanguage: e.target.value as Language
                    })}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '1px solid #ddd',
                      borderRadius: '6px',
                      fontSize: '13px',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="zh-TW">繁體中文</option>
                    <option value="en">English</option>
                    <option value="ja">日本語</option>
                    <option value="ko">한국어</option>
                  </select>
                </div>

                {/* 雙語模式 */}
                <div style={{ marginBottom: '15px' }}>
                  <label style={{
                    fontSize: '13px',
                    color: '#666',
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer'
                  }}>
                    <input
                      type="checkbox"
                      checked={translationSettings.bilingualMode}
                      onChange={(e) => setTranslationSettings({
                        ...translationSettings,
                        bilingualMode: e.target.checked
                      })}
                      style={{ marginRight: '8px' }}
                    />
                    雙語模式（同時顯示原文和翻譯）
                  </label>
                </div>

                <button
                  onClick={saveTranslationSettings}
                  style={{
                    width: '100%',
                    padding: '12px',
                    background: '#4285f4',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: '500',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <Save size={16} />
                  儲存設定
                </button>
              </>
            )}

            <div style={{ fontSize: '12px', color: '#666', marginTop: '15px' }}>
              將轉錄結果翻譯成指定語言，支援雙語對照
            </div>
          </div>

          {/* Settings Message */}
          {settingsMessage && (
            <div style={{
              marginTop: '20px',
              padding: '12px 15px',
              background: settingsMessage.type === 'success' ? '#d4edda' : '#f8d7da',
              color: settingsMessage.type === 'success' ? '#155724' : '#721c24',
              border: `1px solid ${settingsMessage.type === 'success' ? '#c3e6cb' : '#f5c6cb'}`,
              borderRadius: '6px',
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              {settingsMessage.type === 'success' ? <CheckSquare size={14} /> : <AlertTriangle size={14} />}
              {settingsMessage.text}
            </div>
          )}
        </div>
      )}

      {/* Footer Info */}
      <div style={{
        padding: '12px 20px',
        background: '#f5f5f5',
        borderTop: '1px solid #e0e0e0',
        fontSize: '11px',
        color: '#666',
        textAlign: 'center'
      }}>
        {transcriptionProgress
          ? '正在處理音訊，請稍候...'
          : transcriptionResult
          ? '轉錄完成！可儲存至 Notion'
          : isRecording
          ? '音訊正在錄製中，會自動分段處理'
          : segments.length > 0
          ? '錄製完成，可點擊開始轉錄'
          : '在 Google Meet 會議中點擊開始記錄'}
      </div>

      {/* Pulse Animation */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
};

export default SidePanel;
