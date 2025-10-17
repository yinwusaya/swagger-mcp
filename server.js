const express = require('express');
const axios = require('axios');
const config = require('./config');
const path = require('path');

const app = express();
const PORT = config.port;
const SWAGGER_URL = config.swaggerUrl;

// 启用解析 JSON 请求体
app.use(express.json());

// 提供静态文件服务
app.use(express.static('.'));

// 允许跨域请求
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', config.cors.origin);
  res.header('Access-Control-Allow-Methods', config.cors.methods.join(', '));
  res.header('Access-Control-Allow-Headers', config.cors.allowedHeaders.join(', '));
  next();
});

// 缓存Swagger文档
let cachedSwaggerDoc = null;
let lastFetchTime = 0;
const CACHE_DURATION = config.cacheDuration;

// 从远程获取 Swagger 文档
async function fetchSwaggerDoc(url = SWAGGER_URL) {
  const now = Date.now();
  // 如果有缓存且未过期，则直接返回缓存内容
  if (cachedSwaggerDoc && (now - lastFetchTime) < CACHE_DURATION) {
    return cachedSwaggerDoc;
  }
  
  try {
    const response = await axios.get(url);
    cachedSwaggerDoc = response.data;
    lastFetchTime = now;
    return cachedSwaggerDoc;
  } catch (error) {
    console.error('获取 Swagger 文档失败:', error.message);
    // 如果获取失败但有缓存，返回缓存内容
    if (cachedSwaggerDoc) {
      return cachedSwaggerDoc;
    }
    return null;
  }
}

// 根据接口名称查找接口信息
function findApiByName(swaggerDoc, apiName) {
  const paths = swaggerDoc.paths;
  const result = [];
  
  // 确保apiName存在且有toLowerCase方法
  if (!apiName || typeof apiName !== 'string') {
    return result;
  }
  
  for (const path in paths) {
    const pathItem = paths[path];
    for (const method in pathItem) {
      const operation = pathItem[method];
      // 匹配操作ID或者摘要
      if (operation) {
        const operationId = operation.operationId;
        const summary = operation.summary;
        
        if (operationId && typeof operationId === 'string' && operationId.toLowerCase().includes(apiName.toLowerCase())) {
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
        } else if (summary && typeof summary === 'string' && summary.toLowerCase().includes(apiName.toLowerCase())) {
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
  
  return result;
}

// 根据标签查找接口信息
function findApisByTag(swaggerDoc, tagName) {
  const paths = swaggerDoc.paths;
  const result = [];
  
  // 确保tagName存在且有toLowerCase方法
  if (!tagName || typeof tagName !== 'string') {
    return result;
  }
  
  for (const path in paths) {
    const pathItem = paths[path];
    for (const method in pathItem) {
      const operation = pathItem[method];
      if (operation && operation.tags && Array.isArray(operation.tags)) {
        for (const tag of operation.tags) {
          if (tag && typeof tag === 'string' && tag.toLowerCase().includes(tagName.toLowerCase())) {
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
  
  return result;
}

// 将Swagger schema转换为TypeScript类型定义
function convertSchemaToType(schema, components, typeName = 'RootObject', isRoot = true) {
  if (!schema) return 'any';
  
  // 引用类型
  if (schema.$ref) {
    const refPath = schema.$ref.replace('#/components/schemas/', '');
    return refPath;
  }
  
  // 基本类型
  if (schema.type) {
    switch (schema.type) {
      case 'string':
        return 'string';
      case 'number':
      case 'integer':
        return 'number';
      case 'boolean':
        return 'boolean';
      case 'array':
        if (schema.items) {
          const itemType = convertSchemaToType(schema.items, components, `${typeName}Item`, false);
          return `${itemType}[]`;
        }
        return 'any[]';
      case 'object':
        if (schema.properties) {
          let typeStr = '';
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
            typeStr += `  ${propName}${required ? '' : '?'}: ${propType};\n`;
          }
          typeStr += '}';
          return typeStr;
        }
        return 'Record<string, any>';
      default:
        return 'any';
    }
  }
  
  // 处理 allOf、oneOf、anyOf 等组合类型
  if (schema.allOf) {
    // 简单处理 allOf，合并所有类型
    const types = schema.allOf.map(s => convertSchemaToType(s, components, typeName, false));
    return types.join(' & ');
  }
  
  if (schema.oneOf) {
    const types = schema.oneOf.map(s => convertSchemaToType(s, components, typeName, false));
    return types.join(' | ');
  }
  
  if (schema.anyOf) {
    const types = schema.anyOf.map(s => convertSchemaToType(s, components, typeName, false));
    return types.join(' | ');
  }
  
  return 'any';
}

// 生成TypeScript类型定义
function generateTypescriptTypes(swaggerDoc, apiInfo) {
  if (!swaggerDoc || !swaggerDoc.components || !swaggerDoc.components.schemas) {
    return '';
  }
  
  const schemas = swaggerDoc.components.schemas;
  let typeDefinitions = '';
  
  // 收集API中涉及的类型
  const involvedTypes = new Set();
  
  // 从requestBody中提取类型
  if (apiInfo.requestBody && apiInfo.requestBody.content) {
    for (const contentType in apiInfo.requestBody.content) {
      const schema = apiInfo.requestBody.content[contentType].schema;
      if (schema && schema.$ref) {
        const typeName = schema.$ref.replace('#/components/schemas/', '');
        involvedTypes.add(typeName);
      } else if (schema) {
        // 处理内联定义的schema
        collectTypesFromSchema(schema, involvedTypes, schemas);
      }
    }
  }
  
  // 从responses中提取类型
  if (apiInfo.responses) {
    for (const statusCode in apiInfo.responses) {
      const response = apiInfo.responses[statusCode];
      if (response.content) {
        for (const contentType in response.content) {
          const schema = response.content[contentType].schema;
          if (schema && schema.$ref) {
            const typeName = schema.$ref.replace('#/components/schemas/', '');
            involvedTypes.add(typeName);
          } else if (schema) {
            // 处理内联定义的schema
            collectTypesFromSchema(schema, involvedTypes, schemas);
          }
        }
      }
    }
  }
  
  // 递归收集依赖的类型
  const collectedTypes = new Set(involvedTypes);
  const queue = Array.from(involvedTypes);
  
  while (queue.length > 0) {
    const typeName = queue.shift();
    if (schemas[typeName]) {
      collectReferencedTypes(schemas[typeName], collectedTypes, schemas);
    }
  }
  
  // 生成涉及的类型定义
  for (const typeName of collectedTypes) {
    if (schemas[typeName]) {
      const typeDef = convertSchemaToType(schemas[typeName], schemas, typeName);
      typeDefinitions += `${typeDef}\n\n`;
    }
  }
  
  return typeDefinitions;
}

// 从schema中收集类型引用
function collectTypesFromSchema(schema, involvedTypes, schemas) {
  if (!schema) return;
  
  if (schema.$ref) {
    const typeName = schema.$ref.replace('#/components/schemas/', '');
    involvedTypes.add(typeName);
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
  if (!schema) return;
  
  if (schema.$ref) {
    const typeName = schema.$ref.replace('#/components/schemas/', '');
    if (!collectedTypes.has(typeName)) {
      collectedTypes.add(typeName);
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

// 主页路由 - 提供API说明
app.get('/', (req, res) => {
  res.json({
    message: "Swagger MCP 查询服务",
    description: "提供便捷的接口文档查询服务，专为AI工具设计",
    currentSwaggerUrl: SWAGGER_URL,
    endpoints: {
      "/": "显示API说明",
      "/api/search/:name": "根据名称搜索接口 (GET)",
      "/api/search": "根据名称搜索接口 (POST)",
      "/api/tag/:tag": "根据标签搜索接口 (GET)",
      "/api/doc": "获取完整的Swagger文档",
      "/api/set-url": "设置新的Swagger文档地址 (POST)",
      "/api/types/:name": "根据接口名称生成TypeScript类型定义 (GET)"
    },
    config: {
      "环境变量配置": "可以通过设置 SWAGGER_URL 环境变量配置默认文档地址",
      "示例": "SWAGGER_URL=https://your-api.com/v3/api-docs node server.js"
    },
    examples: {
      "搜索用户相关接口": "GET /api/search/user",
      "搜索登录接口": "POST /api/search {\"name\": \"login\"}",
      "按标签搜索": "GET /api/tag/用户",
      "生成TypeScript类型": "GET /api/types/login"
    }
  });
});

// 根据接口名称搜索接口 (GET方法)
app.get('/api/search/:name', async (req, res) => {
  try {
    const apiName = req.params.name;
    const swaggerDoc = await fetchSwaggerDoc();
    
    if (!swaggerDoc) {
      return res.status(500).json({ error: '无法获取Swagger文档' });
    }
    
    const apis = findApiByName(swaggerDoc, apiName);
    
    res.json({
      query: apiName,
      count: apis.length,
      results: apis
    });
  } catch (error) {
    console.error('搜索接口时出错:', error);
    res.status(500).json({ error: '搜索接口时出错' });
  }
});

// 根据接口名称搜索接口 (POST方法)
app.post('/api/search', async (req, res) => {
  try {
    const { name, url } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: '请提供要搜索的接口名称' });
    }
    
    const swaggerDoc = await fetchSwaggerDoc(url);
    
    if (!swaggerDoc) {
      return res.status(500).json({ error: '无法获取Swagger文档' });
    }
    
    const apis = findApiByName(swaggerDoc, name);
    
    res.json({
      query: name,
      swaggerUrl: url || SWAGGER_URL,
      count: apis.length,
      results: apis
    });
  } catch (error) {
    console.error('搜索接口时出错:', error);
    res.status(500).json({ error: '搜索接口时出错' });
  }
});

// 根据标签搜索接口
app.get('/api/tag/:tag', async (req, res) => {
  try {
    const tagName = req.params.tag;
    const swaggerDoc = await fetchSwaggerDoc();
    
    if (!swaggerDoc) {
      return res.status(500).json({ error: '无法获取Swagger文档' });
    }
    
    const apis = findApisByTag(swaggerDoc, tagName);
    
    res.json({
      query: tagName,
      count: apis.length,
      results: apis
    });
  } catch (error) {
    console.error('按标签搜索接口时出错:', error);
    res.status(500).json({ error: '按标签搜索接口时出错' });
  }
});

// 获取完整文档
app.get('/api/doc', async (req, res) => {
  try {
    const { url } = req.query;
    const swaggerDoc = await fetchSwaggerDoc(url);
    
    if (!swaggerDoc) {
      return res.status(500).json({ error: '无法获取Swagger文档' });
    }
    
    res.json(swaggerDoc);
  } catch (error) {
    console.error('获取文档时出错:', error);
    res.status(500).json({ error: '获取文档时出错' });
  }
});

// 设置新的Swagger文档地址
app.post('/api/set-url', (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: '请提供Swagger文档地址' });
    }
    
    // 更新环境变量
    process.env.SWAGGER_URL = url;
    
    // 清除缓存
    cachedSwaggerDoc = null;
    
    res.json({
      message: 'Swagger文档地址已更新',
      newUrl: url
    });
  } catch (error) {
    console.error('设置文档地址时出错:', error);
    res.status(500).json({ error: '设置文档地址时出错' });
  }
});

// 根据接口名称生成TypeScript类型定义
app.get('/api/types/:name', async (req, res) => {
  try {
    const apiName = req.params.name;
    const swaggerDoc = await fetchSwaggerDoc();
    
    if (!swaggerDoc) {
      return res.status(500).json({ error: '无法获取Swagger文档' });
    }
    
    const apis = findApiByName(swaggerDoc, apiName);
    
    if (apis.length === 0) {
      return res.status(404).json({ error: '未找到相关接口' });
    }
    
    // 为每个接口生成TypeScript类型定义
    const results = apis.map(api => {
      const types = generateTypescriptTypes(swaggerDoc, api);
      return {
        path: api.path,
        method: api.method,
        operationId: api.operationId,
        summary: api.summary,
        typescriptTypes: types
      };
    });
    
    res.json({
      query: apiName,
      count: results.length,
      results: results
    });
  } catch (error) {
    console.error('生成TypeScript类型时出错:', error);
    res.status(500).json({ error: '生成TypeScript类型时出错' });
  }
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`Swagger MCP服务正在运行在 http://localhost:${PORT}`);
  console.log(`当前Swagger文档地址: ${SWAGGER_URL}`);
});