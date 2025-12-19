#!/usr/bin/env node

// 调试测试脚本，用于验证修复后的功能

const axios = require('axios');
const { findApiByName, findApisByTag } = require('./mcp-server.js');

async function testWithRealSwaggerDoc() {
  console.log('开始测试...');
  
  try {
    // 使用真实的Swagger文档URL进行测试
    const url = 'https://testerp.jjzn21.com/erp/v3/api-docs/spring';
    console.log(`正在获取Swagger文档: ${url}`);
    
    const response = await axios.get(url);
    const swaggerDoc = response.data;
    
    console.log('成功获取Swagger文档');
    console.log('文档结构检查:');
    console.log('- swaggerDoc存在:', !!swaggerDoc);
    console.log('- swaggerDoc.paths存在:', !!swaggerDoc.paths);
    
    if (swaggerDoc.paths) {
      console.log('- paths数量:', Object.keys(swaggerDoc.paths).length);
    }
    
    // 测试按名称搜索
    console.log('\n--- 测试按名称搜索 ---');
    const nameResults = findApiByName(swaggerDoc, 'log');
    console.log('按名称搜索结果数量:', nameResults.length);
    
    // 测试按标签搜索
    console.log('\n--- 测试按标签搜索 ---');
    const tagResults = findApisByTag(swaggerDoc, 'log');
    console.log('按标签搜索结果数量:', tagResults.length);
    
  } catch (error) {
    console.error('测试过程中出错:', error.message);
    console.error('错误详情:', error);
  }
}

// 运行测试
if (require.main === module) {
  testWithRealSwaggerDoc().catch(console.error);
}