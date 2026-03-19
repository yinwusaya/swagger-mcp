import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import * as swagger from './src/swagger.js';
import * as api from './src/api.js';

// 创建 MCP 服务器
const server = new McpServer(
  {
    name: "Swagger API Documentation Service",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {
        list: true,
      },
    },
  }
);

// 定义MCP工具
server.registerTool(
  "search_api_by_name",
  {
    title: "根据名称搜索API接口",
    description: "根据名称搜索API接口",
    inputSchema: {
      name: z.string().describe("要搜索的API名称"),
      url: z.string().optional().describe("可选的Swagger文档URL")
    }
  },
  async (input) => {
    console.log(`[DEBUG] 调用search_api_by_name工具，输入: ${JSON.stringify(input)}`);
    try {
      const swaggerDoc = await swagger.fetchSwaggerDoc(input.url);
      if (!swaggerDoc) {
        console.log('[DEBUG] 无法获取Swagger文档');
        return {
          content: [{
            type: "text",
            text: "错误: 无法获取Swagger文档"
          }],
          isError: true
        };
      }

      const apis = swagger.findApiByName(swaggerDoc, input.name);

      console.log(`[DEBUG] search_api_by_name工具执行完成，找到${apis.length}个API`);
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            query: input.name,
            count: apis.length,
            results: apis
          }, null, 2)
        }]
      };
    } catch (error) {
      console.error('搜索API时出错:', error);
      return {
        content: [{
          type: "text",
          text: `搜索API时出错: ${error.message}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "search_api_by_tag",
  {
    title: "根据标签搜索API接口",
    description: "根据标签搜索API接口",
    inputSchema: {
      tag: z.string().describe("要搜索的标签名称"),
      url: z.string().optional().describe("可选的Swagger文档URL")
    }
  },
  async (input) => {
    console.log(`[DEBUG] 调用search_api_by_tag工具，输入: ${JSON.stringify(input)}`);
    try {
      const swaggerDoc = await swagger.fetchSwaggerDoc(input.url);
      if (!swaggerDoc) {
        console.log('[DEBUG] 无法获取Swagger文档');
        return {
          content: [{
            type: "text",
            text: "错误: 无法获取Swagger文档"
          }],
          isError: true
        };
      }

      const apis = swagger.findApisByTag(swaggerDoc, input.tag);

      console.log(`[DEBUG] search_api_by_tag工具执行完成，找到${apis.length}个API`);
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            query: input.tag,
            count: apis.length,
            results: apis
          }, null, 2)
        }]
      };
    } catch (error) {
      console.error('按标签搜索API时出错:', error);
      return {
        content: [{
          type: "text",
          text: `按标签搜索API时出错: ${error.message}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "generate_typescript_types",
  {
    title: "为指定的API生成TypeScript类型定义",
    description: "为指定的API生成TypeScript类型定义",
    inputSchema: {
      name: z.string().describe("API名称"),
      url: z.string().optional().describe("可选的Swagger文档URL")
    }
  },
  async (input) => {
    console.log(`[DEBUG] 调用generate_typescript_types工具，输入: ${JSON.stringify(input)}`);
    try {
      const swaggerDoc = await swagger.fetchSwaggerDoc(input.url);
      if (!swaggerDoc) {
        console.log('[DEBUG] 无法获取Swagger文档');
        return {
          content: [{
            type: "text",
            text: "错误: 无法获取Swagger文档"
          }],
          isError: true
        };
      }

      const apis = swagger.findApiByName(swaggerDoc, input.name);

      if (apis.length === 0) {
        console.log('[DEBUG] 未找到相关接口');
        return {
          content: [{
            type: "text",
            text: "未找到相关接口"
          }],
          isError: true
        };
      }

      // 为每个接口生成TypeScript类型定义
      const results = apis.map(apiInfo => {
        console.log(`[DEBUG] 为API生成TypeScript类型: ${apiInfo.operationId}`);
        const types = swagger.generateTypescriptTypes(swaggerDoc, apiInfo);
        return {
          path: apiInfo.path,
          method: apiInfo.method,
          operationId: apiInfo.operationId,
          summary: apiInfo.summary,
          typescriptTypes: types
        };
      });

      console.log(`[DEBUG] generate_typescript_types工具执行完成，处理了${results.length}个API`);
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            query: input.name,
            count: results.length,
            results: results
          }, null, 2)
        }]
      };
    } catch (error) {
      console.error('生成TypeScript类型时出错:', error);
      return {
        content: [{
          type: "text",
          text: `生成TypeScript类型时出错: ${error.message}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "get_full_documentation",
  {
    title: "获取完整的Swagger文档",
    description: "获取完整的Swagger文档",
    inputSchema: {
      url: z.string().optional().describe("可选的Swagger文档URL")
    }
  },
  async (input) => {
    console.log(`[DEBUG] 调用get_full_documentation工具，输入: ${JSON.stringify(input)}`);
    try {
      const swaggerDoc = await swagger.fetchSwaggerDoc(input.url);
      if (!swaggerDoc) {
        console.log('[DEBUG] 无法获取Swagger文档');
        return {
          content: [{
            type: "text",
            text: "错误: 无法获取Swagger文档"
          }],
          isError: true
        };
      }

      console.log('[DEBUG] get_full_documentation工具执行完成');
      return {
        content: [{
          type: "text",
          text: JSON.stringify(swaggerDoc, null, 2)
        }]
      };
    } catch (error) {
      console.error('获取文档时出错:', error);
      return {
        content: [{
          type: "text",
          text: `获取文档时出错: ${error.message}`
        }],
        isError: true
      };
    }
  }
);

server.registerTool(
  "call_api",
  {
    title: "调用API接口",
    description: "直接调用API接口获取真实数据，token支持缓存",
    inputSchema: {
      path: z.string().describe("API接口路径，如 /user/list"),
      url: z.string().describe("Swagger文档地址"),
      query: z.record(z.string(), z.any()).optional().describe("GET请求查询参数或路径参数替换值"),
      body: z.record(z.string(), z.any()).optional().describe("POST/PUT/PATCH请求体"),
      headers: z.record(z.string(), z.string()).optional().describe("请求头，token传入会更新缓存")
    }
  },
  async (input) => {
    console.log(`[DEBUG] 调用call_api工具，输入: ${JSON.stringify(input)}`);
    try {
      // 获取Swagger文档
      const swaggerDoc = await swagger.fetchSwaggerDoc(input.url);
      if (!swaggerDoc) {
        return {
          content: [{
            type: "text",
            text: "错误: 无法获取Swagger文档"
          }],
          isError: true
        };
      }

      // 调用API
      const result = await api.callApi({
        swaggerDoc,
        path: input.path,
        query: input.query,
        body: input.body,
        headers: input.headers
      });

      if (!result.success) {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              error: result.error,
              status: result.status,
              data: result.data
            }, null, 2)
          }],
          isError: true
        };
      }

      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            status: result.status,
            statusText: result.statusText,
            headers: result.headers,
            data: result.data
          }, null, 2)
        }]
      };
    } catch (error) {
      console.error('调用API时出错:', error.message);
      return {
        content: [{
          type: "text",
          text: `调用API时出错: ${error.message}`
        }],
        isError: true
      };
    }
  }
);

// 启动MCP服务
async function main() {
  console.log('[DEBUG] 开始启动MCP服务');
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.log('MCP服务已启动');
  console.log('支持的工具:');
  console.log('- search_api_by_name: 根据名称搜索API接口');
  console.log('- search_api_by_tag: 根据标签搜索API接口');
  console.log('- generate_typescript_types: 为指定的API生成TypeScript类型定义');
  console.log('- get_full_documentation: 获取完整的Swagger文档');
  console.log('- call_api: 直接调用API接口（支持token缓存）');
}

if (import.meta.main) {
  main().catch(error => {
    console.error("MCP服务器错误:", error);
    process.exit(1);
  });
}

export { server };
