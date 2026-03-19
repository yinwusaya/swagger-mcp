import axios from 'axios';
import config from '../config.js';

// 缓存Swagger文档
let cachedSwaggerDoc = null;
let lastFetchTime = 0;
const CACHE_DURATION = config.cacheDuration;
const SWAGGER_URL = config.swaggerUrl;

// 从远程获取 Swagger 文档
async function fetchSwaggerDoc(url = SWAGGER_URL) {
  console.log(`[DEBUG] 开始获取Swagger文档，URL: ${url}`);
  const now = Date.now();
  // 如果有缓存且未过期，则直接返回缓存内容
  if (cachedSwaggerDoc && (now - lastFetchTime) < CACHE_DURATION) {
    console.log('[DEBUG] 使用缓存的Swagger文档');
    return cachedSwaggerDoc;
  }

  try {
    console.log('[DEBUG] 正在从远程获取Swagger文档...');
    const response = await axios.get(url);
    console.log('[DEBUG] 成功获取Swagger文档');
    cachedSwaggerDoc = response.data;
    lastFetchTime = now;
    return cachedSwaggerDoc;
  } catch (error) {
    console.error('获取 Swagger 文档失败:', error.message);
    // 如果获取失败但有缓存，返回缓存内容
    if (cachedSwaggerDoc) {
      console.log('[DEBUG] 返回缓存的Swagger文档');
      return cachedSwaggerDoc;
    }
    return null;
  }
}

// 根据精确路径查找接口
function findApiByPath(swaggerDoc, path) {
  if (!swaggerDoc || !swaggerDoc.paths || !path) {
    return null;
  }

  const paths = swaggerDoc.paths;

  // 先尝试精确匹配
  if (paths[path]) {
    const pathItem = paths[path];
    for (const method in pathItem) {
      const operation = pathItem[method];
      if (operation) {
        return {
          path,
          method: method.toUpperCase(),
          operationId: operation.operationId,
          summary: operation.summary,
          description: operation.description,
          tags: operation.tags,
          parameters: operation.parameters,
          requestBody: operation.requestBody,
          responses: operation.responses
        };
      }
    }
  }

  return null;
}

// 根据接口名称查找接口信息
function findApiByName(swaggerDoc, apiName) {
  console.log(`[DEBUG] 开始根据名称查找API: ${apiName}`);
  const paths = swaggerDoc.paths;
  const result = [];

  // 确保apiName存在且有toLowerCase方法
  if (!apiName || typeof apiName !== 'string') {
    console.log('[DEBUG] API名称无效');
    return result;
  }

  console.log(`[DEBUG] 在${Object.keys(paths).length}个路径中搜索API`);

  // 转换为小写进行比较，同时保留原始大小写比较
  const searchName = apiName.toLowerCase();

  for (const path in paths) {
    const pathItem = paths[path];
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
        // 检查路径是否匹配
        else if (path && typeof path === 'string' &&
                 (path.toLowerCase().includes(searchName) || path.includes(apiName))) {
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
  const paths = swaggerDoc.paths;
  const result = [];

  // 确保tagName存在
  if (!tagName || typeof tagName !== 'string') {
    console.log('[DEBUG] 标签名称无效');
    return result;
  }

  console.log(`[DEBUG] 在${Object.keys(paths).length}个路径中搜索标签`);

  // 转换为小写进行比较，同时保留原始大小写比较
  const searchTag = tagName.toLowerCase();

  for (const path in paths) {
    const pathItem = paths[path];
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

  // 引用类型
  if (schema.$ref) {
    const refPath = schema.$ref.replace('#/components/schemas/', '');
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

// 从schema中收集类型引用
function collectTypesFromSchema(schema, involvedTypes, schemas) {
  console.log('[DEBUG] 从schema中收集类型引用');
  if (!schema) return;

  if (schema.$ref) {
    const typeName = schema.$ref.replace('#/components/schemas/', '');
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
    const typeName = schema.$ref.replace('#/components/schemas/', '');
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

// 生成TypeScript类型定义
function generateTypescriptTypes(swaggerDoc, apiInfo) {
  console.log('[DEBUG] 开始生成TypeScript类型定义');
  if (!swaggerDoc || !swaggerDoc.components || !swaggerDoc.components.schemas) {
    console.log('[DEBUG] Swagger文档中没有schemas定义');
    return '';
  }

  const schemas = swaggerDoc.components.schemas;
  let typeDefinitions = '';

  // 收集API中涉及的类型
  const involvedTypes = new Set();

  // 从requestBody中提取类型
  if (apiInfo.requestBody && apiInfo.requestBody.content) {
    console.log('[DEBUG] 从requestBody中提取类型');
    for (const contentType in apiInfo.requestBody.content) {
      const schema = apiInfo.requestBody.content[contentType].schema;
      if (schema && schema.$ref) {
        const typeName = schema.$ref.replace('#/components/schemas/', '');
        involvedTypes.add(typeName);
        console.log(`[DEBUG] 添加requestBody引用类型: ${typeName}`);
      } else if (schema) {
        // 处理内联定义的schema
        collectTypesFromSchema(schema, involvedTypes, schemas);
      }
    }
  }

  // 从responses中提取类型
  if (apiInfo.responses) {
    console.log('[DEBUG] 从responses中提取类型');
    for (const statusCode in apiInfo.responses) {
      const response = apiInfo.responses[statusCode];
      if (response.content) {
        for (const contentType in response.content) {
          const schema = response.content[contentType].schema;
          if (schema && schema.$ref) {
            const typeName = schema.$ref.replace('#/components/schemas/', '');
            involvedTypes.add(typeName);
            console.log(`[DEBUG] 添加response引用类型: ${typeName}`);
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

export {
  fetchSwaggerDoc,
  findApiByName,
  findApiByPath,
  findApisByTag,
  generateTypescriptTypes
};
