require('dotenv').config();

// 配置文件
module.exports = {
  // 默认端口
  port: process.env.PORT || 3000,
  
  // 默认Swagger文档地址
  swaggerUrl: process.env.SWAGGER_URL || 'https://testerp.jjzn21.com/erp/v3/api-docs/spring',
  
  // 缓存时间（毫秒）
  cacheDuration: process.env.CACHE_DURATION || 5 * 60 * 1000, // 默认5分钟
  
  // 允许跨域
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept']
  }
};