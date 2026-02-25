#!/usr/bin/env node

const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');
const axios = require('axios');
const config = require('./config');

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

// 缓存Swagger文档 - 改为Map结构，以URL为键
let swaggerDocCache = new Map();
const CACHE_DURATION = config.cacheDuration;
const SWAGGER_URL = config.swaggerUrl;

// 从远程获取 Swagger 文档
async function fetchSwaggerDoc(url = SWAGGER_URL) {
  console.log(`[DEBUG] 开始获取Swagger文档，URL: ${url}`);
  const now = Date.now();
  
  // 获取该URL对应的缓存
  let cacheEntry = swaggerDocCache.get(url);
  
  // 如果有缓存且未过期，则直接返回缓存内容
  if (cacheEntry && (now - cacheEntry.lastFetchTime) < CACHE_DURATION) {
    console.log(`[DEBUG] 使用缓存的Swagger文档，URL: ${url}`);
    return cacheEntry.cachedSwaggerDoc;
  }
  
  try {
    console.log('[DEBUG] 正在从远程获取Swagger文档...');
    const response = await axios.get(url);
    console.log('[DEBUG] 成功获取Swagger文档');
    
    // 验证响应数据
    if (!response || !response.data) {
      console.error('[ERROR] 获取的Swagger文档数据为空');
      // 如果有缓存，返回缓存内容
      if (cacheEntry && cacheEntry.cachedSwaggerDoc) {
        console.log(`[DEBUG] 返回缓存的Swagger文档，URL: ${url}`);
        return cacheEntry.cachedSwaggerDoc;
      }
      return null;
    }
    
    // 处理响应数据，确保它是JSON对象而不是字符串
    let swaggerDocData = response.data;
    if (typeof swaggerDocData === 'string') {
      console.log('[DEBUG] 响应数据是字符串，尝试解析为JSON');
      try {
        swaggerDocData = JSON.parse(swaggerDocData);
      } catch (parseError) {
        console.error('[ERROR] 解析Swagger文档JSON时出错:', parseError.message);
        // 如果有缓存，返回缓存内容
        if (cacheEntry && cacheEntry.cachedSwaggerDoc) {
          console.log(`[DEBUG] 返回缓存的Swagger文档，URL: ${url}`);
          return cacheEntry.cachedSwaggerDoc;
        }
        return null;
      }
    }
    
    // 验证解析后的数据
    if (!swaggerDocData || typeof swaggerDocData !== 'object') {
      console.error('[ERROR] 解析后的Swagger文档不是有效的对象');
      // 如果有缓存，返回缓存内容
      if (cacheEntry && cacheEntry.cachedSwaggerDoc) {
        console.log(`[DEBUG] 返回缓存的Swagger文档，URL: ${url}`);
        return cacheEntry.cachedSwaggerDoc;
      }
      return null;
    }
    
    // 更新该URL的缓存
    swaggerDocCache.set(url, {
      cachedSwaggerDoc: swaggerDocData,
      lastFetchTime: now
    });
    
    return swaggerDocData;
  } catch (error) {
    console.error('获取 Swagger 文档失败:', error.message);
    console.error('错误详情:', error);
    // 如果获取失败但有缓存，返回缓存内容
    if (cacheEntry && cacheEntry.cachedSwaggerDoc) {
      console.log(`[DEBUG] 返回缓存的Swagger文档，URL: ${url}`);
      return cacheEntry.cachedSwaggerDoc;
    }
    return null;
  }
}

// 规范化路径 - 提取路径的核心部分用于匹配
function normalizePath(path) {
  if (!path || typeof path !== 'string') return '';
  // 移除开头的斜杠，统一格式
  return path.replace(/^\/+/, '').toLowerCase();
}

// 检查路径是否匹配 - 支持模糊匹配
function isPathMatch(apiPath, searchName) {
  if (!apiPath || !searchName) return false;

  const normalizedPath = normalizePath(apiPath);
  const normalizedSearch = normalizePath(searchName);

  // 1. 完全包含匹配
  if (normalizedPath.includes(normalizedSearch) || normalizedSearch.includes(normalizedPath)) {
    return true;
  }

  // 2. 提取搜索词的路径尾部进行匹配
  // 例如: "whiskey/smoke/gas/list" 提取 "smoke/gas/list" 来匹配 "/smoke/gas/list"
  const searchParts = normalizedSearch.split('/');
  const pathParts = normalizedPath.split('/');

  // 尝试从搜索词的不同位置开始匹配
  for (let i = 0; i < searchParts.length; i++) {
    const partialSearch = searchParts.slice(i).join('/');
    if (partialSearch.length > 0 && normalizedPath.includes(partialSearch)) {
      return true;
    }
  }

  // 3. 检查路径的尾部是否与搜索词的尾部匹配
  for (let i = 1; i <= Math.min(searchParts.length, pathParts.length); i++) {
    const searchTail = searchParts.slice(-i).join('/');
    const pathTail = pathParts.slice(-i).join('/');
    if (searchTail === pathTail && searchTail.length > 0) {
      return true;
    }
  }

  return false;
}

// 根据接口名称查找接口信息
function findApiByName(swaggerDoc, apiName) {
  console.log(`[DEBUG] 开始根据名称查找API: ${apiName}`);

  // 检查swaggerDoc和paths是否存在
  if (!swaggerDoc || !swaggerDoc.paths) {
    console.log('[DEBUG] Swagger文档或paths不存在');
    return [];
  }

  const paths = swaggerDoc.paths;
  const result = [];

  // 确保apiName存在且有toLowerCase方法
  if (!apiName || typeof apiName !== 'string') {
    console.log('[DEBUG] API名称无效');
    return result;
  }

  try {
    console.log(`[DEBUG] 在${Object.keys(paths).length}个路径中搜索API`);
  } catch (e) {
    console.log('[DEBUG] 无法获取路径数量');
    return result;
  }

  // 转换为小写进行比较，同时保留原始大小写比较
  const searchName = apiName.toLowerCase();

  for (const path in paths) {
    const pathItem = paths[path];
    if (!pathItem) continue;

    for (const method in pathItem) {
      const operation = pathItem[method];
      // 匹配操作ID或者摘要
      if (operation) {
        const operationId = operation.operationId;
        const summary = operation.summary;

        // 检查操作ID是否匹配
        if (operationId && typeof operationId === 'string' &&
            (operationId.toLowerCase().includes(searchName) || operationId.includes(apiName))) {
          console.log(`[DEBUG] 找到匹配的操作ID: ${operationId}`);
          result.push({
            path,
            method: method.toUpperCase(),
            operationId: operation.operationId,
            summary: operation.summary,
            description: operation.description,
            tags: operation.tags,
            parameters: operation.parameters,
            requestBody: operation.requestBody,
            responses: operation.responses
          });
        }
        // 检查摘要是否匹配
        else if (summary && typeof summary === 'string' &&
                 (summary.toLowerCase().includes(searchName) || summary.includes(apiName))) {
          console.log(`[DEBUG] 找到匹配的摘要: ${summary}`);
          result.push({
            path,
            method: method.toUpperCase(),
            operationId: operation.operationId,
            summary: operation.summary,
            description: operation.description,
            tags: operation.tags,
            parameters: operation.parameters,
            requestBody: operation.requestBody,
            responses: operation.responses
          });
        }
        // 检查路径是否匹配 - 使用增强的路径匹配
        else if (path && typeof path === 'string' && isPathMatch(path, apiName)) {
          console.log(`[DEBUG] 找到匹配的路径: ${path}`);
          result.push({
            path,
            method: method.toUpperCase(),
            operationId: operation.operationId,
            summary: operation.summary,
            description: operation.description,
            tags: operation.tags,
            parameters: operation.parameters,
            requestBody: operation.requestBody,
            responses: operation.responses
          });
        }
      }
    }
  }

  console.log(`[DEBUG] 找到 ${result.length} 个匹配的API`);
  return result;
}

// 根据标签查找接口信息
function findApisByTag(swaggerDoc, tagName) {
  console.log(`[DEBUG] 开始根据标签查找API: ${tagName}`);
  
  // 检查swaggerDoc和paths是否存在
  if (!swaggerDoc || !swaggerDoc.paths) {
    console.log('[DEBUG] Swagger文档或paths不存在');
    return [];
  }
  
  const paths = swaggerDoc.paths;
  const result = [];
  
  // 确保tagName存在
  if (!tagName || typeof tagName !== 'string') {
    console.log('[DEBUG] 标签名称无效');
    return result;
  }
  
  try {
    console.log(`[DEBUG] 在${Object.keys(paths).length}个路径中搜索标签`);
  } catch (e) {
    console.log('[DEBUG] 无法获取路径数量');
    return result;
  }
  
  // 转换为小写进行比较，同时保留原始大小写比较
  const searchTag = tagName.toLowerCase();
  
  for (const path in paths) {
    const pathItem = paths[path];
    if (!pathItem) continue;
    
    for (const method in pathItem) {
      const operation = pathItem[method];
      if (operation && operation.tags && Array.isArray(operation.tags)) {
        for (const tag of operation.tags) {
          if (tag && typeof tag === 'string' && 
              (tag.toLowerCase().includes(searchTag) || tag.includes(tagName))) {
            console.log(`[DEBUG] 找到匹配的标签: ${tag}`);
            result.push({
              path,
              method: method.toUpperCase(),
              operationId: operation.operationId,
              summary: operation.summary,
              description: operation.description,
              tags: operation.tags,
              parameters: operation.parameters,
              requestBody: operation.requestBody,
              responses: operation.responses
            });
            break; // 找到匹配项后跳出循环
          }
        }
      }
    }
  }
  
  console.log(`[DEBUG] 找到 ${result.length} 个匹配的API`);
  return result;
}

// 将Swagger schema转换为TypeScript类型定义
function convertSchemaToType(schema, components, typeName = 'RootObject', isRoot = true) {
  console.log(`[DEBUG] 转换schema为TypeScript类型: ${typeName}`);
  if (!schema) {
    console.log('[DEBUG] Schema为空，返回any');
    return 'any';
  }

  // 引用类型 - 支持 OpenAPI 3.0 (#/components/schemas/) 和 Swagger 2.0 (#/definitions/)
  if (schema.$ref) {
    let refPath = schema.$ref;
    // 处理 OpenAPI 3.0 格式
    if (refPath.startsWith('#/components/schemas/')) {
      refPath = refPath.replace('#/components/schemas/', '');
    }
    // 处理 Swagger 2.0 格式
    else if (refPath.startsWith('#/definitions/')) {
      refPath = refPath.replace('#/definitions/', '');
    }
    console.log(`[DEBUG] 处理引用类型: ${refPath}`);
    return refPath;
  }
  
  // 基本类型
  if (schema.type) {
    switch (schema.type) {
      case 'string':
        console.log('[DEBUG] 处理字符串类型');
        return 'string';
      case 'number':
      case 'integer':
        console.log('[DEBUG] 处理数字类型');
        return 'number';
      case 'boolean':
        console.log('[DEBUG] 处理布尔类型');
        return 'boolean';
      case 'array':
        if (schema.items) {
          const itemType = convertSchemaToType(schema.items, components, `${typeName}Item`, false);
          console.log(`[DEBUG] 处理数组类型: ${itemType}[]`);
          return `${itemType}[]`;
        }
        console.log('[DEBUG] 处理空数组类型');
        return 'any[]';
      case 'object':
        if (schema.properties) {
          console.log('[DEBUG] 处理对象类型');
          let typeStr = '';

          // 添加类型的 JSDoc 注释
          if (isRoot && schema.description) {
            typeStr += `/** ${schema.description} */\n`;
          }

          if (isRoot) {
            typeStr += `export interface ${typeName} {\n`;
          } else {
            typeStr += `{\n`;
          }

          for (const prop in schema.properties) {
            const propSchema = schema.properties[prop];
            const required = schema.required && schema.required.includes(prop);
            const propType = convertSchemaToType(propSchema, components, `${typeName}_${prop}`, false);
            const propName = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(prop) ? prop : `"${prop}"`;

            // 添加字段的 JSDoc 注释
            if (propSchema.description) {
              typeStr += `  /** ${propSchema.description} */\n`;
            }

            typeStr += `  ${propName}${required ? '' : '?'}: ${propType};\n`;
          }
          typeStr += '}';
          return typeStr;
        }
        console.log('[DEBUG] 处理Record类型');
        return 'Record<string, any>';
      default:
        console.log(`[DEBUG] 处理默认类型: ${schema.type}`);
        return 'any';
    }
  }
  
  // 处理 allOf、oneOf、anyOf 等组合类型
  if (schema.allOf) {
    // 简单处理 allOf，合并所有类型
    const types = schema.allOf.map(s => convertSchemaToType(s, components, typeName, false));
    console.log(`[DEBUG] 处理allOf类型: ${types.join(' & ')}`);
    return types.join(' & ');
  }
  
  if (schema.oneOf) {
    const types = schema.oneOf.map(s => convertSchemaToType(s, components, typeName, false));
    console.log(`[DEBUG] 处理oneOf类型: ${types.join(' | ')}`);
    return types.join(' | ');
  }
  
  if (schema.anyOf) {
    const types = schema.anyOf.map(s => convertSchemaToType(s, components, typeName, false));
    console.log(`[DEBUG] 处理anyOf类型: ${types.join(' | ')}`);
    return types.join(' | ');
  }
  
  console.log('[DEBUG] 无法识别的类型，返回any');
  return 'any';
}

// 生成TypeScript类型定义
function generateTypescriptTypes(swaggerDoc, apiInfo) {
  console.log('[DEBUG] 开始生成TypeScript类型定义');

  // 支持 OpenAPI 3.0 (components.schemas) 和 Swagger 2.0 (definitions)
  let schemas = null;
  if (swaggerDoc.components && swaggerDoc.components.schemas) {
    schemas = swaggerDoc.components.schemas;
    console.log('[DEBUG] 使用 OpenAPI 3.0 格式的 schemas');
  } else if (swaggerDoc.definitions) {
    schemas = swaggerDoc.definitions;
    console.log('[DEBUG] 使用 Swagger 2.0 格式的 definitions');
  }

  if (!schemas) {
    console.log('[DEBUG] Swagger文档中没有schemas或definitions定义');
    return '';
  }
  let typeDefinitions = '';

  // 收集API中涉及的类型
  const involvedTypes = new Set();

  // 从requestBody中提取类型 - 支持 OpenAPI 3.0 和 Swagger 2.0
  if (apiInfo.requestBody && apiInfo.requestBody.content) {
    // OpenAPI 3.0 格式
    console.log('[DEBUG] 从requestBody中提取类型 (OpenAPI 3.0)');
    for (const contentType in apiInfo.requestBody.content) {
      const schema = apiInfo.requestBody.content[contentType].schema;
      if (schema && schema.$ref) {
        let typeName = schema.$ref;
        if (typeName.startsWith('#/components/schemas/')) {
          typeName = typeName.replace('#/components/schemas/', '');
        } else if (typeName.startsWith('#/definitions/')) {
          typeName = typeName.replace('#/definitions/', '');
        }
        involvedTypes.add(typeName);
        console.log(`[DEBUG] 添加requestBody引用类型: ${typeName}`);
      } else if (schema) {
        collectTypesFromSchema(schema, involvedTypes, schemas);
      }
    }
  } else if (apiInfo.parameters) {
    // Swagger 2.0 格式 - 从 parameters 中查找 body 类型的参数
    console.log('[DEBUG] 从parameters中提取类型 (Swagger 2.0)');
    for (const param of apiInfo.parameters) {
      if (param.in === 'body' && param.schema) {
        if (param.schema.$ref) {
          let typeName = param.schema.$ref;
          if (typeName.startsWith('#/components/schemas/')) {
            typeName = typeName.replace('#/components/schemas/', '');
          } else if (typeName.startsWith('#/definitions/')) {
            typeName = typeName.replace('#/definitions/', '');
          }
          involvedTypes.add(typeName);
          console.log(`[DEBUG] 添加parameter引用类型: ${typeName}`);
        } else {
          collectTypesFromSchema(param.schema, involvedTypes, schemas);
        }
      }
    }
  }

  // 从responses中提取类型 - 支持 OpenAPI 3.0 和 Swagger 2.0
  if (apiInfo.responses) {
    console.log('[DEBUG] 从responses中提取类型');
    for (const statusCode in apiInfo.responses) {
      const response = apiInfo.responses[statusCode];
      // OpenAPI 3.0 格式
      if (response.content) {
        for (const contentType in response.content) {
          const schema = response.content[contentType].schema;
          if (schema && schema.$ref) {
            let typeName = schema.$ref;
            if (typeName.startsWith('#/components/schemas/')) {
              typeName = typeName.replace('#/components/schemas/', '');
            } else if (typeName.startsWith('#/definitions/')) {
              typeName = typeName.replace('#/definitions/', '');
            }
            involvedTypes.add(typeName);
            console.log(`[DEBUG] 添加response引用类型: ${typeName}`);
          } else if (schema) {
            collectTypesFromSchema(schema, involvedTypes, schemas);
          }
        }
      }
      // Swagger 2.0 格式 - 直接使用 schema 属性
      else if (response.schema) {
        if (response.schema.$ref) {
          let typeName = response.schema.$ref;
          if (typeName.startsWith('#/components/schemas/')) {
            typeName = typeName.replace('#/components/schemas/', '');
          } else if (typeName.startsWith('#/definitions/')) {
            typeName = typeName.replace('#/definitions/', '');
          }
          involvedTypes.add(typeName);
          console.log(`[DEBUG] 添加response引用类型: ${typeName}`);
        } else {
          collectTypesFromSchema(response.schema, involvedTypes, schemas);
        }
      }
    }
  }
  
  // 递归收集依赖的类型
  const collectedTypes = new Set(involvedTypes);
  const queue = Array.from(involvedTypes);
  
  console.log(`[DEBUG] 开始递归收集依赖类型，初始队列大小: ${queue.length}`);
  while (queue.length > 0) {
    const typeName = queue.shift();
    console.log(`[DEBUG] 处理类型: ${typeName}`);
    if (schemas[typeName]) {
      collectReferencedTypes(schemas[typeName], collectedTypes, schemas);
    }
  }
  
  // 生成涉及的类型定义
  console.log(`[DEBUG] 生成涉及的类型定义，共${collectedTypes.size}个类型`);
  for (const typeName of collectedTypes) {
    if (schemas[typeName]) {
      const typeDef = convertSchemaToType(schemas[typeName], schemas, typeName);
      typeDefinitions += `${typeDef}\n\n`;
    }
  }
  
  console.log('[DEBUG] TypeScript类型定义生成完成');
  return typeDefinitions;
}

// 从schema中收集类型引用
function collectTypesFromSchema(schema, involvedTypes, schemas) {
  console.log('[DEBUG] 从schema中收集类型引用');
  if (!schema) return;

  if (schema.$ref) {
    let typeName = schema.$ref;
    // 支持 OpenAPI 3.0 和 Swagger 2.0 格式
    if (typeName.startsWith('#/components/schemas/')) {
      typeName = typeName.replace('#/components/schemas/', '');
    } else if (typeName.startsWith('#/definitions/')) {
      typeName = typeName.replace('#/definitions/', '');
    }
    involvedTypes.add(typeName);
    console.log(`[DEBUG] 添加引用类型: ${typeName}`);
  } else if (schema.properties) {
    for (const prop in schema.properties) {
      const propSchema = schema.properties[prop];
      collectTypesFromSchema(propSchema, involvedTypes, schemas);
    }
  } else if (schema.items) {
    collectTypesFromSchema(schema.items, involvedTypes, schemas);
  } else if (schema.allOf) {
    schema.allOf.forEach(s => collectTypesFromSchema(s, involvedTypes, schemas));
  } else if (schema.oneOf) {
    schema.oneOf.forEach(s => collectTypesFromSchema(s, involvedTypes, schemas));
  } else if (schema.anyOf) {
    schema.anyOf.forEach(s => collectTypesFromSchema(s, involvedTypes, schemas));
  }
}

// 收集schema中引用的类型
function collectReferencedTypes(schema, collectedTypes, schemas) {
  console.log('[DEBUG] 收集schema中引用的类型');
  if (!schema) return;

  if (schema.$ref) {
    let typeName = schema.$ref;
    // 支持 OpenAPI 3.0 和 Swagger 2.0 格式
    if (typeName.startsWith('#/components/schemas/')) {
      typeName = typeName.replace('#/components/schemas/', '');
    } else if (typeName.startsWith('#/definitions/')) {
      typeName = typeName.replace('#/definitions/', '');
    }
    if (!collectedTypes.has(typeName)) {
      collectedTypes.add(typeName);
      console.log(`[DEBUG] 添加新类型: ${typeName}`);
      // 如果是新类型，添加到队列中继续处理
      if (schemas[typeName]) {
        collectReferencedTypes(schemas[typeName], collectedTypes, schemas);
      }
    }
  } else if (schema.properties) {
    for (const prop in schema.properties) {
      const propSchema = schema.properties[prop];
      collectReferencedTypes(propSchema, collectedTypes, schemas);
    }
  } else if (schema.items) {
    collectReferencedTypes(schema.items, collectedTypes, schemas);
  } else if (schema.allOf) {
    schema.allOf.forEach(s => collectReferencedTypes(s, collectedTypes, schemas));
  } else if (schema.oneOf) {
    schema.oneOf.forEach(s => collectReferencedTypes(s, collectedTypes, schemas));
  } else if (schema.anyOf) {
    schema.anyOf.forEach(s => collectReferencedTypes(s, collectedTypes, schemas));
  }
}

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
      const swaggerDoc = await fetchSwaggerDoc(input.url);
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
      
      const apis = findApiByName(swaggerDoc, input.name);
      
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
      const swaggerDoc = await fetchSwaggerDoc(input.url);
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
      
      const apis = findApisByTag(swaggerDoc, input.tag);
      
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
      name: z.string().describe("API接口地址或API名称"),
      url: z.string().optional().describe("可选的Swagger文档URL")
    }
  },
  async (input) => {
    console.log(`[DEBUG] 调用generate_typescript_types工具，输入: ${JSON.stringify(input)}`);
    try {
      const swaggerDoc = await fetchSwaggerDoc(input.url);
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
      
      const apis = findApiByName(swaggerDoc, input.name);
      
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
      const results = apis.map(api => {
        console.log(`[DEBUG] 为API生成TypeScript类型: ${api.operationId}`);
        const types = generateTypescriptTypes(swaggerDoc, api);
        return {
          path: api.path,
          method: api.method,
          operationId: api.operationId,
          summary: api.summary,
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
      const swaggerDoc = await fetchSwaggerDoc(input.url);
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
}

if (require.main === module) {
  main().catch(error => {
    console.error("MCP服务器错误:", error);
    process.exit(1);
  });
}

module.exports = { server };