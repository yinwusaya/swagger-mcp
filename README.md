# Swagger MCP Service

一个用于查询和生成 Swagger API 文档及 TypeScript 类型的服务。
AI生成的代码，请根据实际需求进行调整和优化。

## 功能特性

- 根据接口名称搜索 API
- 根据标签搜索 API
- 生成 TypeScript 类型定义
- 支持动态配置 Swagger 文档地址
- 支持缓存机制提高性能
- 提供标准 MCP 工具接口


## 配置

创建 `.env` 文件或设置环境变量：

```env
# 端口号 (仅 REST API 模式)
PORT=3000

# Swagger 文档地址
SWAGGER_URL=https://xxxx.com/erp/v3/api-docs/spring

# 缓存时间（毫秒）
CACHE_DURATION=300000
```

## 使用方式

### MCP 模式

请根据实际情况调整
``` json
  {
      "command": "node",
      "args": [
        "c:...\\swagger-mcp\\mcp-server.js"
      ],
      "env": {
        "SWAGGER_URL": "https://xxx/v3/api-docs/spring"
      }
  }
```

支持以下 MCP 工具：

1. `search_api_by_name` - 根据名称搜索 API 接口
2. `search_api_by_tag` - 根据标签搜索 API 接口
3. `generate_typescript_types` - 为指定的 API 生成 TypeScript 类型定义
4. `get_full_documentation` - 获取完整的 Swagger 文档

## 使用示例


## License

ISC