# Swagger MCP Service

一个用于查询和生成 Swagger API 文档及 TypeScript 类型的服务，支持两种运行模式：

1. **REST API 模式** - 通过 HTTP 请求查询 API 信息
2. **MCP 模式** - 作为标准的 Model Context Protocol 服务，可被 AI 工具直接调用

## 功能特性

- 根据接口名称搜索 API
- 根据标签搜索 API
- 生成 TypeScript 类型定义
- 支持动态配置 Swagger 文档地址
- 支持缓存机制提高性能
- 提供标准 MCP 工具接口

## 安装

```bash
npm install
```

## 配置

创建 `.env` 文件或设置环境变量：

```env
# 端口号 (仅 REST API 模式)
PORT=3000

# Swagger 文档地址
SWAGGER_URL=https://testerp.jjzn21.com/erp/v3/api-docs/spring

# 缓存时间（毫秒）
CACHE_DURATION=300000
```

## 使用方式

### REST API 模式

```bash
# 启动服务
npm start

# 或开发模式
npm run dev
```

访问以下端点：

- `GET /api/search/:name` - 根据名称搜索接口
- `POST /api/search` - 根据名称搜索接口（支持指定 URL）
- `GET /api/tag/:tag` - 根据标签搜索接口
- `GET /api/types/:name` - 生成 TypeScript 类型定义
- `GET /api/doc` - 获取完整文档
- `POST /api/set-url` - 设置新的文档地址

### MCP 模式

```bash
# 启动 MCP 服务
npm run start:mcp

# 或开发模式
npm run dev:mcp
```

支持以下 MCP 工具：

1. `search_api_by_name` - 根据名称搜索 API 接口
2. `search_api_by_tag` - 根据标签搜索 API 接口
3. `generate_typescript_types` - 为指定的 API 生成 TypeScript 类型定义
4. `get_full_documentation` - 获取完整的 Swagger 文档

## 使用示例

### REST API 示例

```bash
# 搜索登录相关接口
curl http://localhost:3000/api/search/login

# 生成登录接口的 TypeScript 类型
curl http://localhost:3000/api/types/login

# 按标签搜索
curl http://localhost:3000/api/tag/用户
```

### MCP 工具调用示例

```json
{
  "method": "tools/call",
  "params": {
    "name": "search_api_by_name",
    "arguments": {
      "name": "login"
    }
  }
}
```

或者使用标准的MCP协议进行通信。

## License

ISC