// 簡繁轉換工具
import * as OpenCC from 'opencc-js';

/**
 * 簡繁轉換器
 */
class ChineseConverter {
  private converter: any;

  constructor() {
    // 建立簡體轉繁體的轉換器
    this.converter = OpenCC.Converter({ from: 'cn', to: 'tw' });
    console.log('ChineseConverter 已初始化');
  }

  /**
   * 簡體轉繁體
   */
  toTraditional(text: string): string {
    if (!text || text.trim().length === 0) {
      return text;
    }

    try {
      return this.converter(text);
    } catch (error) {
      console.error('簡繁轉換失敗:', error);
      return text; // 失敗時返回原文
    }
  }

  /**
   * 批次轉換文字陣列
   */
  toTraditionalBatch(texts: string[]): string[] {
    return texts.map(text => this.toTraditional(text));
  }

  /**
   * 檢查文字是否包含簡體字
   * 簡單檢測：如果轉換前後不同，可能包含簡體字
   */
  hasSimplifiedChinese(text: string): boolean {
    const converted = this.toTraditional(text);
    return converted !== text;
  }

  /**
   * 智慧轉換：如果包含簡體字才轉換
   */
  smartConvert(text: string): string {
    if (this.hasSimplifiedChinese(text)) {
      console.log('偵測到簡體字，進行轉換');
      return this.toTraditional(text);
    }
    return text;
  }
}

// 建立單例實例
export const chineseConverter = new ChineseConverter();

/**
 * 快捷函數：簡體轉繁體
 */
export function toTraditionalChinese(text: string): string {
  return chineseConverter.toTraditional(text);
}

/**
 * 快捷函數：批次轉換
 */
export function toTraditionalChineseBatch(texts: string[]): string[] {
  return chineseConverter.toTraditionalBatch(texts);
}

/**
 * 快捷函數：智慧轉換
 */
export function smartConvertChinese(text: string): string {
  return chineseConverter.smartConvert(text);
}
