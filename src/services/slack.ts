// Slack 訊息發送服務
import type { SlackSettings, TranscriptionResult } from '../types';

/**
 * Slack Block Kit 訊息區塊類型
 */
interface SlackBlock {
  type: string;
  text?: {
    type: string;
    text: string;
  };
  elements?: any[];
  fields?: any[];
}

/**
 * Slack 訊息格式
 */
interface SlackMessage {
  text?: string;
  blocks?: SlackBlock[];
  channel?: string;
}

/**
 * Slack 服務類別
 */
export class SlackService {
  private settings: SlackSettings | null = null;

  /**
   * 初始化 Slack 服務
   */
  initialize(settings: SlackSettings): void {
    if (!settings.enabled) {
      throw new Error('Slack 功能未啟用');
    }

    if (settings.authMethod === 'webhook' && !settings.webhookUrl) {
      throw new Error('未設定 Slack Webhook URL');
    }

    if (settings.authMethod === 'bot' && (!settings.botToken || !settings.channel)) {
      throw new Error('未設定 Slack Bot Token 或頻道');
    }

    this.settings = settings;
    console.log('SlackService 已初始化，驗證方式:', settings.authMethod);
  }

  /**
   * 發送轉錄結果到 Slack
   */
  async sendTranscriptionResult(
    result: TranscriptionResult,
    options?: {
      title?: string;
      videoInfo?: {
        title: string;
        channelName?: string;
        thumbnailUrl?: string;
      };
    }
  ): Promise<void> {
    if (!this.settings) {
      throw new Error('SlackService 尚未初始化');
    }

    try {
      const message = this.formatTranscriptionMessage(result, options);

      if (this.settings.authMethod === 'webhook') {
        await this.sendViaWebhook(message);
      } else {
        await this.sendViaBotToken(message);
      }

      console.log('Slack 訊息已發送');
    } catch (error: any) {
      console.error('發送 Slack 訊息失敗:', error);
      throw new Error(error.message || '發送 Slack 訊息失敗');
    }
  }

  /**
   * 格式化轉錄結果為 Slack Block Kit 格式
   */
  private formatTranscriptionMessage(
    result: TranscriptionResult,
    options?: {
      title?: string;
      videoInfo?: {
        title: string;
        channelName?: string;
        thumbnailUrl?: string;
      };
    }
  ): SlackMessage {
    const blocks: SlackBlock[] = [];

    // 標題區塊
    blocks.push({
      type: 'header',
      text: {
        type: 'plain_text',
        text: options?.title || '會議記錄轉錄完成'
      }
    });

    // 影片資訊（如果有）
    if (options?.videoInfo) {
      blocks.push({
        type: 'section',
        fields: [
          {
            type: 'mrkdwn',
            text: `*影片標題:*\n${options.videoInfo.title}`
          },
          ...(options.videoInfo.channelName
            ? [
                {
                  type: 'mrkdwn',
                  text: `*頻道:*\n${options.videoInfo.channelName}`
                }
              ]
            : [])
        ]
      });
    }

    // 摘要區塊
    if (result.summary) {
      blocks.push({
        type: 'divider'
      });

      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*摘要:*\n${result.summary.brief}`
        }
      });

      // 關鍵重點
      if (result.summary.keyPoints && result.summary.keyPoints.length > 0) {
        const keyPointsText = result.summary.keyPoints
          .map((point, index) => `${index + 1}. ${point}`)
          .join('\n');

        blocks.push({
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*關鍵重點:*\n${keyPointsText}`
          }
        });
      }

      // 待辦事項
      if (result.summary.actionItems && result.summary.actionItems.length > 0) {
        const actionItemsText = result.summary.actionItems
          .map((item, index) => `${index + 1}. ${item}`)
          .join('\n');

        blocks.push({
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*待辦事項:*\n${actionItemsText}`
          }
        });
      }
    }

    // 統計資訊
    const durationMinutes = Math.round(result.duration / 1000 / 60);
    const costInfo = result.cost
      ? `$${result.cost.total.toFixed(4)}`
      : '未計算';

    blocks.push({
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `時長: ${durationMinutes} 分鐘 | 成本: ${costInfo}`
        }
      ]
    });

    // 如果有翻譯，添加語言資訊
    if (result.sourceLanguage && result.targetLanguage) {
      blocks.push({
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `語言: ${result.sourceLanguage} → ${result.targetLanguage}`
          }
        ]
      });
    }

    return {
      text: options?.title || '會議記錄轉錄完成',
      blocks,
      ...(this.settings?.authMethod === 'bot' && this.settings.channel
        ? { channel: this.settings.channel }
        : {})
    };
  }

  /**
   * 透過 Webhook 發送訊息
   */
  private async sendViaWebhook(message: SlackMessage): Promise<void> {
    if (!this.settings?.webhookUrl) {
      throw new Error('未設定 Webhook URL');
    }

    const response = await fetch(this.settings.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(message)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Webhook 請求失敗: ${response.status} ${errorText}`);
    }

    const responseText = await response.text();
    if (responseText !== 'ok') {
      throw new Error(`Slack 回應異常: ${responseText}`);
    }
  }

  /**
   * 透過 Bot Token 發送訊息
   */
  private async sendViaBotToken(message: SlackMessage): Promise<void> {
    if (!this.settings?.botToken) {
      throw new Error('未設定 Bot Token');
    }

    const response = await fetch('https://slack.com/api/chat.postMessage', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.settings.botToken}`
      },
      body: JSON.stringify(message)
    });

    if (!response.ok) {
      throw new Error(`Bot API 請求失敗: ${response.status}`);
    }

    const data = await response.json();

    if (!data.ok) {
      throw new Error(`Slack API 錯誤: ${data.error || '未知錯誤'}`);
    }
  }

  /**
   * 測試 Slack 連接
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    if (!this.settings) {
      return { success: false, message: 'SlackService 尚未初始化' };
    }

    try {
      const testMessage: SlackMessage = {
        text: 'Record2Docs 測試訊息',
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: '✅ *Record2Docs 測試訊息*\n\nSlack 連接設定正確！'
            }
          }
        ],
        ...(this.settings.authMethod === 'bot' && this.settings.channel
          ? { channel: this.settings.channel }
          : {})
      };

      if (this.settings.authMethod === 'webhook') {
        await this.sendViaWebhook(testMessage);
      } else {
        await this.sendViaBotToken(testMessage);
      }

      return { success: true, message: '連接測試成功！' };
    } catch (error: any) {
      console.error('Slack 連接測試失敗:', error);
      return {
        success: false,
        message: error.message || '連接測試失敗'
      };
    }
  }

  /**
   * 清理資源
   */
  cleanup(): void {
    this.settings = null;
    console.log('SlackService 已清理');
  }
}

// 建立單例實例
export const slackService = new SlackService();
