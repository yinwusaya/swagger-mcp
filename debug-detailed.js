#!/usr/bin/env node

// 详细调试测试脚本，用于诊断"Cannot convert undefined or null to object"错误

const axios = require('axios');

async function debugSwaggerDoc() {
  console.log('开始详细调试...');
  
  try {
    // 使用真实的Swagger文档URL进行测试
    const url = 'https://testerp.jjzn21.com/erp/v3/api-docs/spring';
    console.log(`正在获取Swagger文档: ${url}`);
    
    const response = await axios.get(url);
    const swaggerDoc = response.data;
    
    console.log('成功获取Swagger文档');
    console.log('文档类型:', typeof swaggerDoc);
    console.log('文档是否为null:', swaggerDoc === null);
    console.log('文档是否为undefined:', swaggerDoc === undefined);
    
    // 检查swaggerDoc是否存在
    if (!swaggerDoc) {
      console.log('错误: swaggerDoc为null或undefined');
      return;
    }
    
    console.log('文档结构检查:');
    console.log('- swaggerDoc存在:', !!swaggerDoc);
    console.log('- swaggerDoc类型:', typeof swaggerDoc);
    
    // 检查paths是否存在
    console.log('- swaggerDoc.paths存在:', !!swaggerDoc.paths);
    if (swaggerDoc.paths) {
      console.log('- swaggerDoc.paths类型:', typeof swaggerDoc.paths);
      try {
        console.log('- paths数量:', Object.keys(swaggerDoc.paths).length);
      } catch (e) {
        console.log('- 获取paths数量时出错:', e.message);
      }
    } else {
      console.log('- swaggerDoc.paths为null或undefined');
    }
    
    // 显示文档的部分内容
    console.log('\n文档前200个字符:');
    console.log(JSON.stringify(swaggerDoc).substring(0, 200));
    
    // 检查是否是字符串而不是对象
    if (typeof swaggerDoc === 'string') {
      console.log('\n警告: 文档是字符串，尝试解析为JSON');
      try {
        const parsed = JSON.parse(swaggerDoc);
        console.log('解析成功，重新检查结构:');
        console.log('- parsed存在:', !!parsed);
        console.log('- parsed.paths存在:', !!parsed.paths);
        if (parsed.paths) {
          console.log('- parsed.paths类型:', typeof parsed.paths);
          try {
            console.log('- parsed paths数量:', Object.keys(parsed.paths).length);
          } catch (e) {
            console.log('- 获取parsed paths数量时出错:', e.message);
          }
        }
      } catch (parseError) {
        console.log('解析JSON时出错:', parseError.message);
      }
    }
    
  } catch (error) {
    console.error('测试过程中出错:', error.message);
    console.error('错误详情:', error);
    
    // 检查是否有响应数据
    if (error.response) {
      console.log('响应状态:', error.response.status);
      console.log('响应头:', error.response.headers);
      console.log('响应数据类型:', typeof error.response.data);
      console.log('响应数据前200个字符:', JSON.stringify(error.response.data).substring(0, 200));
    }
  }
}

// 运行测试
if (require.main === module) {
  debugSwaggerDoc().catch(console.error);
}