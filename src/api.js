import axios from 'axios';

// Token缓存
let cachedToken = null;

// 设置token
function setToken(token) {
  cachedToken = token;
  console.log('[DEBUG] 更新token缓存');
}

// 获取缓存的token
function getToken() {
  return cachedToken;
}

// 替换路径参数，如 /user/{id} -> /user/123
function replacePathParams(path, params) {
  if (!path || !params) return path;

  let result = path;
  for (const key in params) {
    const pattern = new RegExp(`\\{${key}\\}`, 'g');
    result = result.replace(pattern, params[key]);
  }
  return result;
}

// 构建查询字符串
function buildQueryString(params) {
  if (!params || Object.keys(params).length === 0) return '';

  const queryParts = [];
  for (const key in params) {
    const value = params[key];
    if (value !== undefined && value !== null) {
      queryParts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
    }
  }
  return queryParts.join('&');
}

// 获取API基础地址
function getBaseUrl(swaggerDoc) {
  if (swaggerDoc.servers && swaggerDoc.servers.length > 0) {
    return swaggerDoc.servers[0].url;
  }
  return '';
}

// 调用API接口
async function callApi(options) {
  const {
    swaggerDoc,    // Swagger 文档
    path,          // API 路径
    query,         // 查询参数
    body,          // 请求体
    headers        // 请求头
  } = options;

  // 根据路径查找接口信息
  const { findApiByPath } = require('./swagger');
  const apiInfo = findApiByPath(swaggerDoc, path);
  if (!apiInfo) {
    return {
      success: false,
      error: `未找到接口 ${path}`
    };
  }

  // 处理token缓存
  if (headers && headers.token) {
    setToken(headers.token);
  }
  const token = getToken();

  // 替换路径参数
  let finalPath = replacePathParams(path, query);

  // 构建请求URL
  const baseUrl = getBaseUrl(swaggerDoc);
  let queryString = '';

  // 对于GET请求，参数放在query string中
  if (apiInfo.method === 'GET' && query) {
    // 移除已经用于路径替换的参数
    const queryParams = { ...query };
    for (const key in queryParams) {
      if (path.includes(`{${key}}`)) {
        delete queryParams[key];
      }
    }
    queryString = buildQueryString(queryParams);
  }

  // 构建完整URL
  let fullUrl = baseUrl + finalPath;
  if (queryString) {
    fullUrl += `?${queryString}`;
  }

  console.log(`[DEBUG] 请求URL: ${fullUrl}`);
  console.log(`[DEBUG] 请求方法: ${apiInfo.method}`);
  console.log(`[DEBUG] Token: ${token ? '已设置' : '未设置'}`);

  // 构建请求配置
  const axiosConfig = {
    method: apiInfo.method.toLowerCase(),
    url: fullUrl,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  };

  // 对于POST/PUT/PATCH，添加body
  if (['POST', 'PUT', 'PATCH'].includes(apiInfo.method) && body) {
    axiosConfig.data = body;
  }

  try {
    // 发起请求
    const response = await axios(axiosConfig);

    console.log(`[DEBUG] 响应状态: ${response.status}`);
    console.log(`[DEBUG] 响应数据: ${JSON.stringify(response.data).substring(0, 200)}...`);

    return {
      success: true,
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      data: response.data
    };
  } catch (error) {
    console.error('调用API时出错:', error.message);
    return {
      success: false,
      error: error.message,
      status: error.response?.status,
      data: error.response?.data
    };
  }
}

export {
  setToken,
  getToken,
  replacePathParams,
  buildQueryString,
  getBaseUrl,
  callApi
};
