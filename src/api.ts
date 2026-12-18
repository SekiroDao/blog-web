import axios from 'axios';

// 创建 Axios 实例
const api = axios.create({
  baseURL: '/api', // 同源，由 nginx 把 /api/ 反代到后端 8092
  timeout: 10000,
});

// 不需要携带token的接口白名单
const NO_TOKEN_WHITELIST = [
  '/auth/send',    // 发送验证码
  '/auth/verify',  // 验证验证码
  '/auth/register',// 注册账号
  '/auth/login'    // 登录账号
  // 注意：/article 接口需要认证，已从白名单中移除
];

// 请求拦截器：只给需要登录的接口加token
api.interceptors.request.use(
  (config) => {
    // 检查当前请求是否在白名单里，白名单接口不加token
    const isWhiteList = NO_TOKEN_WHITELIST.some(path => config.url?.includes(path));
    
    // 调试日志
    console.log('📡 API请求拦截:', {
      url: config.url,
      isWhiteList,
      hasToken: !!localStorage.getItem('token')
    });
    
    if (!isWhiteList) {
      // 非白名单接口，才添加Authorization头
      const token = localStorage.getItem('token');
      if (token) {
        // 尝试多种方式携带token，以兼容不同的后端实现
        config.headers.Authorization = `Bearer ${token}`;
        // 同时设置token字段（有些后端用这个）
        config.headers.token = token;
        console.log('✅ 已添加Authorization和token头');
      } else {
        console.warn('⚠️ 需要token但localStorage中没有token!');
      }
    } else {
      console.log('🔓 白名单接口，不添加token');
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 响应拦截器：统一处理错误
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // 只有非白名单接口的401，才处理登录过期
    const isWhiteList = NO_TOKEN_WHITELIST.some(path => error.config?.url?.includes(path));
    const isArticleList = error.config?.url === '/article';

    // 只有文章列表接口允许未登录访问，其余 /article/* 的 401 都是登录过期，
    // 用 includes('/article') 会把点赞、评论、发布也一起静默吞掉，用户只能一直看到「操作失败」
    if (isArticleList && error.response?.status === 401) {
      console.log('文章列表接口未登录，静默处理');
      return Promise.reject(error);
    }
    
    // 登录接口的401不触发全局清空（登录失败是正常情况）
    const isLoginRequest = error.config?.url?.includes('/auth/login');
    if (isLoginRequest && error.response?.status === 401) {
      console.log('登录失败，不触发全局token清空');
      return Promise.reject(error);
    }
    
    if (!isWhiteList && error.response?.status === 401) {
      // 检查是否真的有token（避免页面刚刷新时并发请求导致误判）
      const currentToken = localStorage.getItem('token');
      if (!currentToken) {
        console.log('没有token，跳过401处理');
        return Promise.reject(error);
      }
      
      // 打印详细的401错误信息
      console.error('🚨 401错误详情:', {
        url: error.config?.url,
        hasToken: !!currentToken,
        tokenPreview: currentToken.substring(0, 20) + '...',
        response: error.response?.data
      });
      
      // 清除失效的登录状态
      localStorage.removeItem('token');
      localStorage.removeItem('isLoggedIn');
      localStorage.removeItem('userInfo');
      localStorage.removeItem('userId');
      
      // 提示用户
      alert('登录已过期，请重新登录');
      
      // 跳转到首页
      window.location.href = '/';
    } else {
      // 其他错误统一打印，不弹窗干扰注册流程
      console.error('API请求错误:', error);
    }
    return Promise.reject(error);
  }
);

export default api;