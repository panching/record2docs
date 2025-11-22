// Notion API 服務
import { Client } from '@notionhq/client';
import type { NotionPageParams } from '../types';

/**
 * Notion Database 資訊
 */
export interface NotionDatabase {
  id: string;
  title: string;
  url: string;
}

/**
 * Notion 服務類別
 */
export class NotionService {
  private client: Client | null = null;

  /**
   * 初始化 Notion 服務
   */
  initialize(apiKey: string): void {
    this.client = new Client({
      auth: apiKey,
    });
    console.log('NotionService 已初始化');
  }

  /**
   * 驗證 API Key 是否有效
   */
  async validateApiKey(): Promise<boolean> {
    if (!this.client) {
      throw new Error('NotionService 尚未初始化');
    }

    try {
      // 嘗試獲取用戶資訊來驗證 API Key
      await this.client.users.me({});
      return true;
    } catch (error: any) {
      console.error('Notion API Key 驗證失敗:', error);
      if (error?.status === 401) {
        return false;
      }
      throw error;
    }
  }

  /**
   * 獲取所有可用的 Databases
   */
  async getDatabases(): Promise<NotionDatabase[]> {
    if (!this.client) {
      throw new Error('NotionService 尚未初始化');
    }

    try {
      const response = await this.client.search({
        filter: {
          property: 'object',
          value: 'database',
        },
        sort: {
          direction: 'descending',
          timestamp: 'last_edited_time',
        },
      });

      const databases: NotionDatabase[] = [];

      for (const result of response.results) {
        if (result.object === 'database') {
          const db = result as any;
          const title = this.extractDatabaseTitle(db);

          databases.push({
            id: db.id,
            title: title || '未命名資料庫',
            url: db.url,
          });
        }
      }

      console.log(`找到 ${databases.length} 個 Notion Databases`);
      return databases;
    } catch (error: any) {
      console.error('獲取 Notion Databases 失敗:', error);

      if (error?.status === 401) {
        throw new Error('Notion API Key 無效或已過期');
      }

      if (error?.status === 403) {
        throw new Error('Notion API Key 權限不足');
      }

      throw new Error(error?.message || '獲取 Databases 失敗');
    }
  }

  /**
   * 建立 Notion 頁面
   */
  async createPage(params: NotionPageParams, databaseId?: string): Promise<string> {
    if (!this.client) {
      throw new Error('NotionService 尚未初始化');
    }

    try {
      console.log('開始建立 Notion 頁面...');

      // 建立頁面內容區塊
      const blocks = this.buildPageBlocks(params);

      // 建立頁面參數
      const pageParams: any = {
        children: blocks,
      };

      // 如果有指定 database，加入 parent 和 properties
      if (databaseId) {
        pageParams.parent = {
          type: 'database_id',
          database_id: databaseId,
        };
        pageParams.properties = {
          title: {
            title: [
              {
                text: {
                  content: params.title,
                },
              },
            ],
          },
        };
      } else {
        // 如果沒有指定 database，建立獨立頁面（需要有 parent page）
        // 這種情況下我們可以建立在用戶的 workspace root
        throw new Error('必須指定 Database ID');
      }

      const response = await this.client.pages.create(pageParams);

      console.log('Notion 頁面建立成功');
      return (response as any).url;
    } catch (error: any) {
      console.error('建立 Notion 頁面失敗:', error);

      if (error?.status === 401) {
        throw new Error('Notion API Key 無效或已過期');
      }

      if (error?.status === 400) {
        throw new Error('頁面格式錯誤，請檢查內容');
      }

      if (error?.status === 404) {
        throw new Error('找不到指定的 Database，請確認 Database ID 是否正確');
      }

      throw new Error(error?.message || '建立頁面失敗');
    }
  }

  /**
   * 建立頁面內容區塊
   */
  private buildPageBlocks(params: NotionPageParams): any[] {
    const blocks: any[] = [];

    // 標題
    blocks.push({
      object: 'block',
      type: 'heading_1',
      heading_1: {
        rich_text: [
          {
            type: 'text',
            text: {
              content: params.title,
            },
          },
        ],
      },
    });

    // 日期與影片資訊
    const metadata: string[] = [`📅 ${params.date}`];

    if (params.videoInfo) {
      metadata.push(`📹 ${params.videoInfo.title}`);
      metadata.push(`👤 ${params.videoInfo.channelName}`);
    }

    blocks.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [
          {
            type: 'text',
            text: {
              content: metadata.join('\n'),
            },
          },
        ],
      },
    });

    blocks.push({
      object: 'block',
      type: 'divider',
      divider: {},
    });

    // 會議大綱（如果有）
    if (params.summary.outline && params.summary.outline.length > 0) {
      blocks.push({
        object: 'block',
        type: 'heading_2',
        heading_2: {
          rich_text: [
            {
              type: 'text',
              text: {
                content: '📋 會議大綱',
              },
            },
          ],
        },
      });

      params.summary.outline.forEach((item, index) => {
        const outlineText = item.description
          ? `${index + 1}. ${item.title} - ${item.description}`
          : `${index + 1}. ${item.title}`;

        blocks.push({
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content: outlineText,
                },
              },
            ],
          },
        });
      });

      blocks.push({
        object: 'block',
        type: 'divider',
        divider: {},
      });
    }

    // 會議摘要
    blocks.push({
      object: 'block',
      type: 'heading_2',
      heading_2: {
        rich_text: [
          {
            type: 'text',
            text: {
              content: '📝 會議摘要',
            },
          },
        ],
      },
    });

    blocks.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [
          {
            type: 'text',
            text: {
              content: params.summary.brief,
            },
          },
        ],
      },
    });

    // 關鍵重點
    blocks.push({
      object: 'block',
      type: 'heading_2',
      heading_2: {
        rich_text: [
          {
            type: 'text',
            text: {
              content: '⭐ 關鍵重點',
            },
          },
        ],
      },
    });

    params.summary.keyPoints.forEach((point) => {
      blocks.push({
        object: 'block',
        type: 'bulleted_list_item',
        bulleted_list_item: {
          rich_text: [
            {
              type: 'text',
              text: {
                content: point,
              },
            },
          ],
        },
      });
    });

    // 待辦事項（如果有）
    if (params.summary.actionItems && params.summary.actionItems.length > 0) {
      blocks.push({
        object: 'block',
        type: 'heading_2',
        heading_2: {
          rich_text: [
            {
              type: 'text',
              text: {
                content: '✅ 待辦事項',
              },
            },
          ],
        },
      });

      params.summary.actionItems.forEach((action) => {
        blocks.push({
          object: 'block',
          type: 'to_do',
          to_do: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content: action,
                },
              },
            ],
            checked: false,
          },
        });
      });
    }

    // 完整逐字稿
    if (params.fullTranscript) {
      blocks.push({
        object: 'block',
        type: 'divider',
        divider: {},
      });

      blocks.push({
        object: 'block',
        type: 'heading_2',
        heading_2: {
          rich_text: [
            {
              type: 'text',
              text: {
                content: '📄 完整逐字稿',
              },
            },
          ],
        },
      });

      // Notion 每個 block 的文字限制是 2000 字，需要分段
      const transcriptChunks = this.chunkText(params.fullTranscript, 1900);

      transcriptChunks.forEach((chunk) => {
        blocks.push({
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content: chunk,
                },
              },
            ],
          },
        });
      });
    } else if (params.transcript && params.transcript.length > 0) {
      // 或者使用分段逐字稿
      blocks.push({
        object: 'block',
        type: 'divider',
        divider: {},
      });

      blocks.push({
        object: 'block',
        type: 'heading_2',
        heading_2: {
          rich_text: [
            {
              type: 'text',
              text: {
                content: '📄 逐字稿',
              },
            },
          ],
        },
      });

      params.transcript.forEach((segment) => {
        const content = `[${segment.timestamp}] ${segment.text}`;

        blocks.push({
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content: content.substring(0, 2000), // Notion 文字限制
                },
              },
            ],
          },
        });
      });
    }

    return blocks;
  }

  /**
   * 將長文本分段（Notion 每個 block 限制 2000 字）
   */
  private chunkText(text: string, maxLength: number = 1900): string[] {
    const chunks: string[] = [];
    let currentChunk = '';

    const lines = text.split('\n');

    for (const line of lines) {
      if (currentChunk.length + line.length + 1 > maxLength) {
        if (currentChunk) {
          chunks.push(currentChunk);
          currentChunk = '';
        }

        // 如果單行就超過限制，強制分割
        if (line.length > maxLength) {
          for (let i = 0; i < line.length; i += maxLength) {
            chunks.push(line.substring(i, i + maxLength));
          }
        } else {
          currentChunk = line;
        }
      } else {
        currentChunk += (currentChunk ? '\n' : '') + line;
      }
    }

    if (currentChunk) {
      chunks.push(currentChunk);
    }

    return chunks;
  }

  /**
   * 提取 Database 標題
   */
  private extractDatabaseTitle(database: any): string {
    try {
      if (database.title && database.title.length > 0) {
        return database.title[0]?.plain_text || database.title[0]?.text?.content || '';
      }
      return '';
    } catch (error) {
      console.error('提取 Database 標題失敗:', error);
      return '';
    }
  }

  /**
   * 清理資源
   */
  cleanup(): void {
    this.client = null;
    console.log('NotionService 已清理');
  }
}

// 建立單例實例
export const notionService = new NotionService();
