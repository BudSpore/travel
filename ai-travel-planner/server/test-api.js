// 测试百炼 API 连接
const https = require('https');

const API_KEY = 'sk-15f74568171b4161a44b1d38abb16bc1';

const data = JSON.stringify({
  model: 'qwen-turbo',
  input: {
    messages: [
      {
        role: 'user',
        content: '你好，请简单介绍一下自己'
      }
    ]
  },
  parameters: {
    result_format: 'message'
  }
});

const options = {
  hostname: 'dashscope.aliyuncs.com',
  port: 443,
  path: '/api/v1/services/aigc/text-generation/generation',
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json',
    'Content-Length': data.length
  }
};

console.log('正在测试百炼 API 连接...\n');

const req = https.request(options, (res) => {
  console.log(`状态码: ${res.statusCode}`);
  console.log(`响应头: ${JSON.stringify(res.headers, null, 2)}\n`);

  let responseData = '';

  res.on('data', (chunk) => {
    responseData += chunk;
  });

  res.on('end', () => {
    try {
      const parsed = JSON.parse(responseData);
      console.log('API 响应成功！');
      console.log(JSON.stringify(parsed, null, 2));
      
      if (parsed.output && parsed.output.text) {
        console.log('\n✅ 模型回复:', parsed.output.text);
      } else if (parsed.output && parsed.output.choices) {
        console.log('\n✅ 模型回复:', parsed.output.choices[0].message.content);
      }
    } catch (e) {
      console.error('解析响应失败:', e.message);
      console.log('原始响应:', responseData);
    }
  });
});

req.on('error', (e) => {
  console.error('❌ 请求失败:', e.message);
});

req.write(data);
req.end();
