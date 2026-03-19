# Swagger MCP 工具使用指南

本文档供 AI 工具调用，描述可用的 MCP 工具及使用方式。

---

## 可用工具

### search_api_by_name - 根据名称搜索 API

根据接口名称（operationId、summary 或路径）搜索匹配的 API 接口。

**搜索维度说明：**

| 维度 | 说明 | 示例 |
|------|------|------|
| `operationId` | 接口唯一标识符，通常是英文驼峰命名 | `login`、`listUser`、`getUserInfo` |
| `summary` | 接口简要描述，可能是中文 | `用户登录`、`查询订单`、`获取验证码` |
| `path` | API 接口路径 | `/user/login`、`/auth/`、`/api/users` |

**参数：**
```json
{
  "name": "login",
  "url": "Swagger 文档地址"
}
```

**使用示例：**

| 搜索类型 | 示例 |
|---------|------|
| 按 operationId | `{ "name": "login" }` → 找到 `login`、`userLogin` 等 |
| 按 summary | `{ "name": "查询" }` → 找到所有包含"查询"的接口 |
| 按 path | `{ "name": "/user" }` → 找到 `/user/login`、`/user/list` 等 |

**返回：**
```json
{
  "query": "login",
  "count": 2,
  "results": [
    {
      "path": "/api/auth/login",
      "method": "POST",
      "operationId": "login",
      "summary": "用户登录",
      "description": "提供用户名密码进行登录认证",
      "tags": ["认证"],
      "parameters": [...],
      "requestBody": {...},
      "responses": {...}
    }
  ]
}
```

---

### search_api_by_tag - 根据标签搜索 API

根据接口的标签（tag）搜索所有匹配的 API 接口。

**参数：**
```json
{
  "tag": "用户",
  "url": "Swagger 文档地址"
}
```

**返回：** 同上，包含所有匹配 tag 的接口列表。

---

### generate_typescript_types - 生成 TypeScript 类型

为指定 API 生成完整的 TypeScript 类型定义（请求体、响应体及嵌套类型）。

**参数：**
```json
{
  "name": "/user/list",
  "url": "Swagger 文档地址"
}
```

**说明：** `name` 应传入具体的接口路径（会匹配包含该路径的所有接口）。建议传入完整路径以精确定位到单个接口。

**返回：**
```json
{
  "query": "login",
  "count": 1,
  "results": [
    {
      "path": "/api/auth/login",
      "method": "POST",
      "operationId": "login",
      "summary": "用户登录",
      "typescriptTypes": "export interface LoginRequest {\n  username: string;\n  password: string;\n}\n\nexport interface LoginResponse {\n  token: string;\n  userId: number;\n  expiresIn: number;\n}"
    }
  ]
}
```

---

### get_full_documentation - 获取完整 Swagger 文档

获取完整的 Swagger/OpenAPI 文档内容。

**参数：**
```json
{
  "url": "Swagger 文档地址"
}
```

---

### call_api - 调用 API 接口

直接调用 API 接口获取真实数据，支持 token 缓存。

**参数：**
```json
{
  "path": "/user/list",
  "url": "https://out.jjzn21.com/louis/v3/api-docs",
  "query": {
    "pageSize": 999,
    "userid": 123
  },
  "body": {
    "userName": "admin",
    "password": "123456"
  },
  "headers": {
    "token": "xxx"
  }
}
```

**参数说明：**

| 字段 | 必填 | 说明 |
|------|------|------|
| `path` | ✅ | API 接口路径，如 `/user/list`、`/user/{userid}` |
| `url` | ✅ | Swagger 文档地址 |
| `query` | ❌ | GET 请求查询参数，或路径参数替换值 |
| `body` | ❌ | POST/PUT/PATCH 请求体 |
| `headers` | ❌ | 请求头，`token` 传入会更新缓存 |

**路径参数处理：**
- 如 `/userinfo/{userid}`，将 `{userid}` 替换为 `query.userid` 的值
- 如果参数缺失，保留原占位符

**Token 缓存机制：**
- 首次调用需传入 `headers.token` 设置 token
- 后续调用不传 `token` 会自动使用缓存的 token
- 再次传入 `token` 会更新缓存

**返回：**
```json
{
  "status": 200,
  "statusText": "OK",
  "headers": {...},
  "data": {...}
}
```

**使用示例：**

```json
// 首次调用（设置 token）
call_api: {
  "path": "/user/login",
  "url": "https://out.jjzn21.com/louis/v3/api-docs",
  "headers": { "token": "6FeE5tIDY1hO" },
  "body": { "userName": "admin", "password": "123456" }
}

// 后续调用（使用缓存的 token）
call_api: {
  "path": "/user/list",
  "url": "https://out.jjzn21.com/louis/v3/api-docs",
  "query": { "pageSize": 999 }
}

// 路径参数替换
call_api: {
  "path": "/userinfo/{userid}",
  "url": "https://out.jjzn21.com/louis/v3/api-docs",
  "query": { "userid": 123 }
}
```

---

## 返回字段说明

| 字段 | 说明 |
|------|------|
| `path` | API 接口路径，如 `/api/users/{id}` |
| `method` | HTTP 方法：GET、POST、PUT、DELETE、PATCH |
| `operationId` | 接口唯一标识符 |
| `summary` | 接口简要描述 |
| `description` | 接口详细描述 |
| `tags` | 接口所属标签分组 |
| `parameters` | 请求参数列表（含 name、in、required、schema 等） |
| `requestBody` | 请求体定义（含 content、schema） |
| `responses` | 响应定义，各状态码对应的响应结构 |

---
