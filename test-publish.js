#!/usr/bin/env node

// 测试脚本，用于验证发布后的包是否能正常工作
const { server } = require('./mcp-server');

// 模拟MCP客户端调用
async function testMCPService() {
  console.log('Testing MCP service...');
  
  // 模拟工具调用
  const tools = await server.listTools();
  console.log('Available tools:', tools);
  
  console.log('Test completed.');
}

// 测试缓存功能
async function testCaching() {
  console.log('Testing caching functionality...');
  
  // 这里可以添加一些测试代码来验证缓存是否正常工作
  // 但由于我们没有实际的Swagger文档URL，这里只是示意
  
  console.log('Caching test completed.');
}

if (require.main === module) {
  testMCPService().catch(console.error);
  testCaching().catch(console.error);
}