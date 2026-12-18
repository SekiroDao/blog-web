import { useState, useEffect } from 'react';
import { X, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import api from '../api';

interface AccountPasswordSetupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  phoneNumber?: string;
}

export function AccountPasswordSetup({ open, onOpenChange, phoneNumber }: AccountPasswordSetupProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // 弹窗打开时自动清空表单
  useEffect(() => {
    if (open) {
      setUsername('');
      setPassword('');
      setConfirmPassword('');
      setError('');
    }
  }, [open]);

  const isUsernameValid = username.trim().length >= 2;
  const isPasswordValid = password.length >= 6;
  const isConfirmValid = confirmPassword === password && confirmPassword.length > 0;
  const isValid = isUsernameValid && isPasswordValid && isConfirmValid;

  const handleComplete = async () => {
    if (!isValid) return;

    setIsLoading(true);
    setError('');

    try {
      const phone = phoneNumber || localStorage.getItem('registerPhone');
      const code = localStorage.getItem('registerCode');

      if (!phone || !code) {
        setError('验证信息已过期，请重新获取验证码');
        return;
      }

      const response = await api.post('/auth/register', {
        code,
        username: username.trim(),
        phone,
        password,
        confirmPassword,
      });

      const resData = response.data as { code?: number; message?: string; msg?: string };
      const ok = resData?.code === 200 || resData?.code === 0;
      if (ok) {
        localStorage.removeItem('registerPhone');
        localStorage.removeItem('registerCode');
        onOpenChange(false);
        setTimeout(() => {
          window.location.reload();
        }, 100);
      } else {
        setError(resData?.msg || resData?.message || '注册失败，请重试');
      }
    } catch (error: any) {
      console.error('注册失败：', error);
      const d = error.response?.data;
      setError(
        (d?.msg || d?.message || (typeof d === 'string' ? d : '')) ||
          '网络异常，注册失败'
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center">
      {/* 背景遮罩：点击关闭 */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
      />

      {/* 弹窗内容 */}
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden z-[10001]">
        {/* 顶部装饰条 */}
        <div className="h-2 bg-gradient-to-r from-blue-600 to-blue-800" />

        {/* 关闭按钮 */}
        <button
          onClick={() => onOpenChange(false)}
          className="absolute top-4 right-4 p-1 hover:bg-gray-100 rounded-full transition-colors"
          disabled={isLoading}
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>

        {/* 标题 */}
        <div className="px-8 pt-8 pb-6 border-b border-gray-100">
          <h2 className="text-2xl font-semibold text-gray-900 text-center">设置账号密码</h2>
        </div>

        {/* 内容区 */}
        <div className="px-8 py-8">
          {error && (
            <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="space-y-6">
            {/* 用户名 */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">用户名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="请输入用户名（至少2位）"
                disabled={isLoading}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
              />
            </div>

            {/* 密码 */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">密码</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码（至少6位）"
                  disabled={isLoading}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all pr-10 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {/* 确认密码 */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">确认密码</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="请再次输入密码"
                  disabled={isLoading}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all pr-10 outline-none"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                  {password === confirmPassword && confirmPassword && (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  )}
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    disabled={isLoading}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* 提交按钮 */}
            <button
              onClick={handleComplete}
              disabled={!isValid || isLoading}
              className="w-full py-4 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 text-white font-medium hover:from-blue-700 hover:to-blue-600 disabled:from-gray-300 disabled:to-gray-300 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-500/30 disabled:shadow-none text-base"
            >
              {isLoading ? '注册中...' : '完成注册'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}