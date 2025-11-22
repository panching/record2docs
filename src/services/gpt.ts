// GPT API 摘要生成服務
import OpenAI from 'openai';
import type { OutlineItem } from '../types';

/**
 * 摘要生成結果
 */
export interface SummaryResult {
  outline?: OutlineItem[]; // 會議大綱（新增）
  summary: string;
  keyPoints: string[];
  actionItems?: string[];
}

/**
 * GPT 服務類別
 */
export class GPTService {
  private client: OpenAI | null = null;

  /**
   * 初始化 GPT 服務
   */
  initialize(apiKey: string): void {
    this.client = new OpenAI({
      apiKey,
      dangerouslyAllowBrowser: true // Chrome Extension 環境需要
    });
    console.log('GPTService 已初始化');
  }

  /**
   * 生成會議重點摘要
   */
  async generateSummary(
    transcript: string,
    options?: {
      includeActionItems?: boolean;
      language?: string;
      maxLength?: number;
    }
  ): Promise<SummaryResult> {
    if (!this.client) {
      throw new Error('GPTService 尚未初始化');
    }

    try {
      console.log('開始生成會議摘要...');

      const systemPrompt = this.buildSystemPrompt(options);
      const userPrompt = this.buildUserPrompt(transcript, options);

      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini', // 使用 GPT-4o-mini 節省成本
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: userPrompt
          }
        ],
        temperature: 0.7,
        max_tokens: options?.maxLength || 1000
      });

      const content = response.choices[0]?.message?.content;

      if (!content) {
        throw new Error('GPT 未返回內容');
      }

      console.log('摘要生成完成');

      // 解析 GPT 回應
      return this.parseSummaryResponse(content);
    } catch (error: any) {
      console.error('GPT API 生成摘要失敗:', error);

      // 處理常見錯誤
      if (error?.status === 401) {
        throw new Error('OpenAI API Key 無效或已過期');
      }

      if (error?.status === 429) {
        throw new Error('API 請求次數已達上限，請稍後再試');
      }

      if (error?.status === 400 && error?.message?.includes('token')) {
        throw new Error('逐字稿過長，請縮短錄製時間');
      }

      throw new Error(error?.message || '生成摘要失敗');
    }
  }

  /**
   * 建立系統提示詞
   */
  private buildSystemPrompt(options?: any): string {
    const includeActionItems = options?.includeActionItems ?? true;
    const includeOutline = options?.includeOutline ?? true;

    let prompt = `你是一個專業的會議記錄助手。請分析以下會議逐字稿，並提供：
`;

    let sectionNumber = 1;

    // 會議大綱
    if (includeOutline) {
      prompt += `
${sectionNumber}. **會議大綱**：識別會議的主要議程和章節結構，每個議程包含標題和簡短描述`;
      sectionNumber++;
    }

    // 會議摘要
    prompt += `
${sectionNumber}. **會議摘要**：用 2-3 段話總結會議的主要內容和結論`;
    sectionNumber++;

    // 關鍵重點
    prompt += `
${sectionNumber}. **關鍵重點**：列出 3-5 個最重要的討論重點`;
    sectionNumber++;

    // 行動項目
    if (includeActionItems) {
      prompt += `
${sectionNumber}. **行動項目**：如果會議中提到需要執行的任務或決策，請列出來`;
    }

    prompt += `

請使用**繁體中文**輸出，格式清晰易讀。

輸出格式範例：
---`;

    if (includeOutline) {
      prompt += `
## 會議大綱
1. 開場與目標說明 - 介紹本次會議的主要目的
2. 專案進度報告 - 各團隊分享目前進度
3. 問題討論與解決方案 - 針對遇到的挑戰進行討論
4. 下一步行動規劃 - 確定後續工作事項
`;
    }

    prompt += `
## 會議摘要
[摘要內容...]

## 關鍵重點
- 重點 1
- 重點 2
- 重點 3
`;

    if (includeActionItems) {
      prompt += `
## 行動項目
- 行動 1
- 行動 2
`;
    }

    prompt += `---`;

    return prompt;
  }

  /**
   * 建立用戶提示詞
   */
  private buildUserPrompt(transcript: string, _options?: any): string {
    // 如果逐字稿太長，截取前面部分
    const maxLength = 10000; // 約 2500 tokens
    const truncatedTranscript = transcript.length > maxLength
      ? transcript.substring(0, maxLength) + '\n\n[逐字稿過長，已截取...]'
      : transcript;

    return `以下是會議逐字稿：\n\n${truncatedTranscript}\n\n請分析並生成摘要。`;
  }

  /**
   * 解析 GPT 回應
   */
  private parseSummaryResponse(content: string): SummaryResult {
    // 嘗試解析結構化輸出
    const outlineMatch = content.match(/##\s*會議大綱\s*\n([\s\S]*?)(?=##|$)/);
    const summaryMatch = content.match(/##\s*會議摘要\s*\n([\s\S]*?)(?=##|$)/);
    const keyPointsMatch = content.match(/##\s*關鍵重點\s*\n([\s\S]*?)(?=##|$)/);
    const actionItemsMatch = content.match(/##\s*行動項目\s*\n([\s\S]*?)(?=##|$)/);

    // 提取會議大綱
    const outline: OutlineItem[] = [];
    if (outlineMatch) {
      const outlineText = outlineMatch[1];
      // 匹配格式：1. 標題 - 描述 或 1. 標題
      const outlineItems = outlineText.match(/\d+\.\s*([^-\n]+)(?:\s*-\s*([^\n]+))?/g);
      if (outlineItems) {
        outlineItems.forEach(item => {
          const match = item.match(/\d+\.\s*([^-\n]+)(?:\s*-\s*([^\n]+))?/);
          if (match) {
            outline.push({
              title: match[1].trim(),
              description: match[2]?.trim()
            });
          }
        });
      }
    }

    // 提取摘要
    let summary = '';
    if (summaryMatch) {
      summary = summaryMatch[1].trim();
    } else {
      // 如果沒有結構化格式，使用整個內容的前半部分
      const lines = content.split('\n');
      summary = lines.slice(0, Math.min(5, lines.length)).join('\n').trim();
    }

    // 提取關鍵重點
    const keyPoints: string[] = [];
    if (keyPointsMatch) {
      const pointsText = keyPointsMatch[1];
      const points = pointsText.match(/[-•]\s*(.+)/g);
      if (points) {
        keyPoints.push(...points.map(p => p.replace(/^[-•]\s*/, '').trim()));
      }
    }

    // 提取行動項目
    const actionItems: string[] = [];
    if (actionItemsMatch) {
      const actionsText = actionItemsMatch[1];
      const actions = actionsText.match(/[-•]\s*(.+)/g);
      if (actions) {
        actionItems.push(...actions.map(a => a.replace(/^[-•]\s*/, '').trim()));
      }
    }

    return {
      outline: outline.length > 0 ? outline : undefined,
      summary: summary || content.trim(),
      keyPoints: keyPoints.length > 0 ? keyPoints : ['無法提取關鍵重點'],
      actionItems: actionItems.length > 0 ? actionItems : undefined
    };
  }

  /**
   * 生成簡短摘要（適用於預覽）
   */
  async generateBriefSummary(transcript: string): Promise<string> {
    if (!this.client) {
      throw new Error('GPTService 尚未初始化');
    }

    try {
      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: '請用 1-2 句話總結以下內容，使用繁體中文。'
          },
          {
            role: 'user',
            content: transcript.substring(0, 2000) // 只取前面部分
          }
        ],
        temperature: 0.5,
        max_tokens: 100
      });

      return response.choices[0]?.message?.content || '無法生成摘要';
    } catch (error) {
      console.error('生成簡短摘要失敗:', error);
      return '摘要生成失敗';
    }
  }

  /**
   * 估算成本
   * GPT-4o-mini: 約 $0.15 / 1M input tokens, $0.60 / 1M output tokens
   * 平均一個中文字約 2-3 tokens
   */
  estimateCost(transcriptLength: number): number {
    const estimatedTokens = transcriptLength * 2.5; // 估算 tokens
    const inputCost = (estimatedTokens / 1000000) * 0.15;
    const outputCost = (1000 / 1000000) * 0.60; // 假設輸出 1000 tokens
    return inputCost + outputCost;
  }

  /**
   * 清理資源
   */
  cleanup(): void {
    this.client = null;
    console.log('GPTService 已清理');
  }
}

// 建立單例實例
export const gptService = new GPTService();
