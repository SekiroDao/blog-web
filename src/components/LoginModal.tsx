import { X } from 'lucide-react'; 
import { useState } from 'react'; 
import api from '../api';
import { wsManager } from '../utils/websocket';

interface LoginModalProps { 
  isOpen: boolean; 
  onClose: () => void; 
  onLogin: () => void; 
  onRegisterClick: () => void; 
}

export function LoginModal({ isOpen, onClose, onLogin, onRegisterClick }: LoginModalProps) { 
  const [username, setUsername] = useState(''); 
  const [password, setPassword] = useState('');

  if (!isOpen) return null; 

  const handleSubmit = async (e: React.FormEvent) => { 
    e.preventDefault(); 
    console.log('准备发送的登录数据:', { username, password });
    try {
      const res = await api.post('/auth/login', {
        username: username, 
        password: password 
      });
      
      console.log('🔐 登录接口完整响应:', res.data);
      
      const body = res.data as {
        code?: number;
        msg?: string;
        message?: string;
        data?: { token?: string; userInfo?: { id?: number; username?: string }; id?: number; username?: string };
        token?: string;
        userInfo?: { id?: number; username?: string };
        id?: number;
        username?: string;
      };
      
      const ok = body?.code === 200 || body?.code === 0;
      if (!ok) {
        alert(body?.msg || body?.message || '登录失败');
        return;
      }
      
      const token = body?.data?.token ?? body?.token;
      console.log('🔑 提取到的token:', token);
      
      if (!token) {
        alert('登录响应缺少 token');
        return;
      }
      
      // 尝试多种路径提取 userInfo，确保兼容性
      const userInfo = body?.data?.userInfo 
        ?? body?.userInfo 
        ?? (body?.data && { id: body.data.id, username: body.data.username });
        
      console.log('👤 用户信息:', userInfo);
      
      localStorage.setItem('token', token);
      if (userInfo) {
        localStorage.setItem('userInfo', JSON.stringify(userInfo));
        if (userInfo.id != null) {
          localStorage.setItem('userId', String(userInfo.id));
        }
      }
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.removeItem('registerPhone');
      localStorage.removeItem('registerCode');
      
      console.log('✅ 登录信息已保存到localStorage');
      console.log('验证token:', localStorage.getItem('token'));
      
      // 登录成功后重置 WebSocket 状态，刷新后会自动重连
      wsManager.reset();
      
      onLogin();
      // 刷新页面，App.tsx 会自动建立 WebSocket 连接
      window.location.reload();
      // 3. 跳转到首页（可选，刷新后会自动跳转）
      // navigate('/');
    } catch (error) {
      console.error('登录失败:', error);
      alert('登录失败，请检查用户名和密码');
    }
  };

  return ( 
    <div className="fixed inset-0 z-50 flex items-center justify-center"> 
      {/* 背景遮罩 */} 
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm" 
        onClick={onClose} 
      /> 
      
      {/* 弹窗内容 */} 
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden"> 
        {/* 顶部装饰条 */} 
        <div className="h-2 bg-gradient-to-r from-blue-600 to-blue-800" /> 
        
        {/* 关闭按钮 */} 
        <button 
          onClick={onClose} 
          className="absolute top-4 right-4 p-1 hover:bg-gray-100 rounded-full transition-colors" 
        > 
          <X className="w-5 h-5 text-gray-500" /> 
        </button> 

        {/* 表单内容 */} 
        <div className="p-8"> 
          <h2 className="text-2xl font-semibold text-gray-800 mb-2">欢迎回来</h2> 
          <p className="text-gray-600 mb-6">请登录您的账户</p> 

          <form onSubmit={handleSubmit} className="space-y-5"> 
            <div> 
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2"> 
                用户名 
              </label> 
              <input 
                id="username" 
                type="text" 
                value={username} 
                onChange={(e) => setUsername(e.target.value)} 
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                placeholder="请输入用户名" 
                required 
              /> 
            </div> 

            <div> 
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2"> 
                密码 
              </label> 
              <input 
                id="password" 
                type="password" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                placeholder="请输入密码" 
                required 
              /> 
            </div> 

            <div className="flex items-center justify-between text-sm"> 
              <label className="flex items-center cursor-pointer"> 
                <input type="checkbox" className="mr-2 w-4 h-4 text-blue-600 rounded" /> 
                <span className="text-gray-600">记住我</span> 
              </label> 
              <a href="#" className="text-blue-600 hover:text-blue-700 hover:underline"> 
                忘记密码？ 
              </a> 
            </div> 

            <button 
              type="submit" 
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium shadow-sm hover:shadow-md" 
            > 
              登录 
            </button> 
          </form> 

          <div className="mt-6 text-center text-sm text-gray-600"> 
            还没有账户？ 
            <button 
              className="text-blue-600 hover:text-blue-700 font-medium ml-1 hover:underline"
              onClick={() => {
                onClose();
                onRegisterClick();
              }}
            > 
              立即注册 
            </button> 
          </div> 
        </div> 
      </div>
    </div>
  ); 
 }