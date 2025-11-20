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

if (require.main === module) {
  testMCPService().catch(console.error);
}