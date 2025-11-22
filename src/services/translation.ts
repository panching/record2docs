// 翻譯服務
import OpenAI from 'openai';
import type { Language } from '../types';

/**
 * 語言名稱映射
 */
const LANGUAGE_NAMES: Record<Language, string> = {
  'zh-TW': '繁體中文',
  'en': 'English',
  'ja': '日本語',
  'ko': '한국어'
};

/**
 * 翻譯服務類別
 */
export class TranslationService {
  private client: OpenAI | null = null;

  /**
   * 初始化翻譯服務
   */
  initialize(apiKey: string): void {
    this.client = new OpenAI({
      apiKey,
      dangerouslyAllowBrowser: true
    });
    console.log('TranslationService 已初始化');
  }

  /**
   * 翻譯文字
   */
  async translateText(
    text: string,
    sourceLanguage: Language,
    targetLanguage: Language
  ): Promise<string> {
    if (!this.client) {
      throw new Error('TranslationService 尚未初始化');
    }

    if (sourceLanguage === targetLanguage) {
      return text; // 相同語言不需翻譯
    }

    try {
      console.log(`翻譯文字：${sourceLanguage} -> ${targetLanguage}`);

      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini', // 使用 GPT-4o-mini 降低成本
        messages: [
          {
            role: 'system',
            content: `You are a professional translator. Translate the following text from ${LANGUAGE_NAMES[sourceLanguage]} to ${LANGUAGE_NAMES[targetLanguage]}.
Maintain the original meaning, tone, and formatting. Do not add any explanations or additional content.`
          },
          {
            role: 'user',
            content: text
          }
        ],
        temperature: 0.3 // 降低溫度以獲得更穩定的翻譯
      });

      const translatedText = response.choices[0]?.message?.content || '';

      console.log('翻譯完成');
      return translatedText;
    } catch (error: any) {
      console.error('翻譯失敗:', error);
      throw new Error(error?.message || '翻譯失敗');
    }
  }

  /**
   * 批次翻譯陣列內容
   */
  async translateArray(
    items: string[],
    sourceLanguage: Language,
    targetLanguage: Language
  ): Promise<string[]> {
    if (!this.client) {
      throw new Error('TranslationService 尚未初始化');
    }

    if (sourceLanguage === targetLanguage || items.length === 0) {
      return items; // 相同語言或空陣列不需翻譯
    }

    try {
      console.log(`批次翻譯 ${items.length} 個項目：${sourceLanguage} -> ${targetLanguage}`);

      // 將陣列內容合併為帶編號的文字
      const numberedText = items.map((item, index) => `${index + 1}. ${item}`).join('\n');

      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are a professional translator. Translate the following numbered list from ${LANGUAGE_NAMES[sourceLanguage]} to ${LANGUAGE_NAMES[targetLanguage]}.
Keep the same numbering format (1. 2. 3. etc.). Maintain the original meaning and tone. Do not add explanations.`
          },
          {
            role: 'user',
            content: numberedText
          }
        ],
        temperature: 0.3
      });

      const translatedText = response.choices[0]?.message?.content || '';

      // 解析帶編號的翻譯結果
      const translatedItems = translatedText
        .split('\n')
        .map(line => line.replace(/^\d+\.\s*/, '').trim())
        .filter(line => line.length > 0);

      console.log('批次翻譯完成');

      // 確保返回相同數量的項目
      if (translatedItems.length !== items.length) {
        console.warn(`翻譯結果數量不符：原始 ${items.length}, 翻譯 ${translatedItems.length}`);
        // 如果數量不符，補足或截斷
        while (translatedItems.length < items.length) {
          translatedItems.push(items[translatedItems.length]);
        }
        return translatedItems.slice(0, items.length);
      }

      return translatedItems;
    } catch (error: any) {
      console.error('批次翻譯失敗:', error);
      throw new Error(error?.message || '批次翻譯失敗');
    }
  }

  /**
   * 翻譯轉錄結果
   */
  async translateTranscription(
    fullTranscript: string,
    summary: {
      brief: string;
      keyPoints: string[];
      actionItems?: string[];
    },
    sourceLanguage: Language,
    targetLanguage: Language
  ): Promise<{
    translatedTranscript: string;
    briefTranslated: string;
    keyPointsTranslated: string[];
    actionItemsTranslated?: string[];
  }> {
    if (sourceLanguage === targetLanguage) {
      return {
        translatedTranscript: fullTranscript,
        briefTranslated: summary.brief,
        keyPointsTranslated: summary.keyPoints,
        actionItemsTranslated: summary.actionItems
      };
    }

    console.log('開始翻譯轉錄結果...');

    try {
      // 並行翻譯各個部分以提高效率
      const [
        translatedTranscript,
        briefTranslated,
        keyPointsTranslated,
        actionItemsTranslated
      ] = await Promise.all([
        // 翻譯完整逐字稿
        this.translateText(fullTranscript, sourceLanguage, targetLanguage),

        // 翻譯摘要
        this.translateText(summary.brief, sourceLanguage, targetLanguage),

        // 翻譯關鍵重點
        this.translateArray(summary.keyPoints, sourceLanguage, targetLanguage),

        // 翻譯行動項目（如果有）
        summary.actionItems
          ? this.translateArray(summary.actionItems, sourceLanguage, targetLanguage)
          : Promise.resolve(undefined)
      ]);

      console.log('轉錄結果翻譯完成');

      return {
        translatedTranscript,
        briefTranslated,
        keyPointsTranslated,
        actionItemsTranslated
      };
    } catch (error: any) {
      console.error('翻譯轉錄結果失敗:', error);
      throw error;
    }
  }

  /**
   * 估算翻譯成本
   * GPT-4o-mini: 輸入 $0.15 / 1M tokens，輸出 $0.60 / 1M tokens
   * 假設平均 1 字約 1.5 tokens（中文/英文混合）
   */
  estimateCost(textLength: number): number {
    const estimatedTokens = textLength * 1.5;
    const inputCost = (estimatedTokens / 1000000) * 0.15;
    const outputCost = (estimatedTokens / 1000000) * 0.60;
    return inputCost + outputCost;
  }

  /**
   * 清理資源
   */
  cleanup(): void {
    this.client = null;
    console.log('TranslationService 已清理');
  }
}

// 建立單例實例
export const translationService = new TranslationService();
