const axios = require('axios');
const config = require('./config');

// 从mcp-server.js复制相关函数
async function fetchSwaggerDoc(url = config.swaggerUrl) {
  try {
    console.log(`获取Swagger文档: ${url}`);
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    console.error('获取Swagger文档失败:', error.message);
    return null;
  }
}

// 根据接口名称查找接口信息
function findApiByName(swaggerDoc, apiName) {
  console.log(`开始根据名称查找API: ${apiName}`);
  const paths = swaggerDoc.paths;
  const result = [];
  
  // 确保apiName存在且有toLowerCase方法
  if (!apiName || typeof apiName !== 'string') {
    console.log('API名称无效');
    return result;
  }
  
  console.log(`在${Object.keys(paths).length}个路径中搜索API`);
  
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
          console.log(`找到匹配的操作ID: ${operationId}`);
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
          console.log(`找到匹配的摘要: ${summary}`);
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
          console.log(`找到匹配的路径: ${path}`);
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
  
  console.log(`找到 ${result.length} 个匹配的API`);
  return result;
}

// 根据标签查找接口信息
function findApisByTag(swaggerDoc, tagName) {
  console.log(`开始根据标签查找API: ${tagName}`);
  const paths = swaggerDoc.paths;
  const result = [];
  
  // 确保tagName存在
  if (!tagName || typeof tagName !== 'string') {
    console.log('标签名称无效');
    return result;
  }
  
  console.log(`在${Object.keys(paths).length}个路径中搜索标签`);
  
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
            console.log(`找到匹配的标签: ${tag}`);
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
  
  console.log(`找到 ${result.length} 个匹配的API`);
  return result;
}

// 测试函数
async function testSearchFunctions() {
  console.log('开始测试搜索函数...');
  
  // 获取Swagger文档
  const swaggerDoc = await fetchSwaggerDoc();
  if (!swaggerDoc) {
    console.log('无法获取Swagger文档');
    return;
  }
  
  console.log('成功获取Swagger文档');
  
  // 测试findApiByName函数
  console.log('\n=== 测试findApiByName函数 ===');
  const loginApis = findApiByName(swaggerDoc, 'login');
  console.log('查找"login"相关接口结果:', JSON.stringify(loginApis, null, 2));
  
  const authApis = findApiByName(swaggerDoc, 'auth');
  console.log('查找"auth"相关接口结果:', JSON.stringify(authApis, null, 2));
  
  // 测试findApisByTag函数
  console.log('\n=== 测试findApisByTag函数 ===');
  const loginTagApis = findApisByTag(swaggerDoc, '登录');
  console.log('查找标签"登录"相关接口结果:', JSON.stringify(loginTagApis, null, 2));
  
  console.log('\n测试完成');
}

// 执行测试
testSearchFunctions().catch(console.error);