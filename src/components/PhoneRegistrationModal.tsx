import { useState } from 'react';
import { X } from 'lucide-react';
import api from '../api';

/** 兼容常见 Spring 封装：code=200 / code=0、success、纯字符串、无 body 的 2xx */
function isVerifyApiSuccess(status: number, data: unknown): boolean {
  if (status < 200 || status >= 300) return false;
  if (data == null || data === '') return true;
  if (typeof data === 'string') return true;
  if (typeof data !== 'object') return true;
  const d = data as Record<string, unknown>;
  if (d.success === false) return false;
  if (d.success === true) return true;
  if (d.error != null && String(d.error).length > 0) return false;
  if ('code' in d && d.code !== undefined && d.code !== null && d.code !== '') {
    const n = Number(d.code);
    if (!Number.isNaN(n)) return n === 200 || n === 0;
    const s = String(d.code);
    return s === '200' || s === '0';
  }
  return true;
}

// 组件Props类型定义
interface PhoneRegistrationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLoginClick?: () => void;
  onVerifySuccess?: (ctx: { phone: string; code: string }) => void;
}

// 正确的React函数组件
export function PhoneRegistrationModal({ 
  open, 
  onOpenChange, 
  onLoginClick, 
  onVerifySuccess 
}: PhoneRegistrationModalProps) {
  // 组件内部状态定义（所有报错的变量都在这里定义）
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [receivedCode, setReceivedCode] = useState('');

  // 发送验证码
  const handleSendCode = async () => {
    if (phoneNumber.length !== 11) {
      setError('请输入正确的11位手机号');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await api.get(`/auth/send?phone=${phoneNumber}`);

      if (response.data?.code === 200) {
        setCountdown(60);
        if (typeof response.data.data === 'string') {
          setReceivedCode(response.data.data);
        }

        // 倒计时定时器
        const timer = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              clearInterval(timer);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } else {
        setError(response.data?.message || '发送验证码失败');
      }
    } catch (error: any) {
      console.error('发送验证码失败:', error);
      setError(error.response?.data?.message || '网络异常');
    } finally {
      setIsLoading(false);
    }
  };

  // 立即注册（验证验证码）
  const handleRegister = async () => {
    if (isLoading) return;

    if (phoneNumber.length !== 11) {
      setError('请输入正确的11位手机号');
      return;
    }
    if (verificationCode.length !== 6) {
      setError('请输入6位验证码');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      // 后端为 @RequestParam，需 query 或表单；JSON body 无法绑定到 phone
      const res = await api.post('/auth/verify', null, {
        params: {
          phone: phoneNumber,
          code: verificationCode,
        },
      });
      const data = res.data;
      const ok = isVerifyApiSuccess(res.status, data);
      if (ok) {
        localStorage.setItem('registerPhone', phoneNumber);
        localStorage.setItem('registerCode', verificationCode);
        if (data && typeof data === 'object' && 'data' in data) {
          const inner = (data as { data?: { token?: string; userInfo?: unknown } }).data;
          if (inner?.token) localStorage.setItem('token', inner.token);
          if (inner?.userInfo)
            localStorage.setItem('userInfo', JSON.stringify(inner.userInfo));
        }
        onVerifySuccess?.({ phone: phoneNumber, code: verificationCode });
        onOpenChange(false);
      } else {
        const msg =
          data && typeof data === 'object'
            ? (data as { message?: string; msg?: string }).message ||
              (data as { msg?: string }).msg
            : undefined;
        setError(msg || '验证失败');
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      console.error('注册验证失败:', err);
      setError(ax.response?.data?.message || '验证失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  // 弹窗关闭时不渲染
  if (!open) return null;

  // 正确返回JSX，解决「不是有效JSX组件」的报错
  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
      />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden z-[9999]">
        <div className="h-2 bg-gradient-to-r from-blue-600 to-blue-800" />
        
        {/* 关闭按钮 */}
        <button
          onClick={() => onOpenChange(false)}
          className="absolute top-4 right-4 p-1 hover:bg-gray-100 rounded-full transition-colors"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>

        {/* 标题 */}
        <div className="px-8 pt-8 pb-6 border-b border-gray-100">
          <h2 className="text-2xl font-semibold text-gray-900 text-center">手机号注册</h2>
        </div>

        {/* 表单内容 */}
        <div className="px-8 py-8">
          {/* 错误提示 */}
          {error && (
            <div className="mb-6 p-3 bg-red-50 text-red-600 rounded-lg text-sm">
              {error}
            </div>
          )}
          {/* 验证码提示 */}
          {receivedCode && (
            <div className="mb-6 p-3 bg-green-50 text-green-600 rounded-lg text-sm">
              验证码: {receivedCode}
            </div>
          )}

          <div className="space-y-6">
            {/* 手机号输入框 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">手机号</label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 11))}
                placeholder="请输入手机号"
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-base"
                maxLength={11}
              />
            </div>

            {/* 验证码输入框 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">验证码</label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="请输入验证码"
                  className="flex-1 px-4 py-3 rounded-lg border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-base"
                  maxLength={6}
                />
                <button
                  onClick={handleSendCode}
                  disabled={phoneNumber.length !== 11 || countdown > 0 || isLoading}
                  className="px-6 py-3 rounded-lg bg-blue-50 text-blue-600 font-medium hover:bg-blue-100 disabled:bg-gray-100 disabled:text-gray-400 transition-colors whitespace-nowrap"
                >
                  {countdown > 0 ? `${countdown}秒` : '获取验证码'}
                </button>
              </div>
            </div>

            {/* 用户协议勾选 */}
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                id="agreement"
                className="mt-1 w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500/20"
                defaultChecked
              />
              <label htmlFor="agreement" className="text-sm text-gray-600">
                我已阅读并同意
                <a href="#" className="text-blue-600 hover:text-blue-700 hover:underline mx-1">《用户协议》</a>
                和
                <a href="#" className="text-blue-600 hover:text-blue-700 hover:underline mx-1">《隐私政策》</a>
              </label>
            </div>
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="px-8 pb-8">
          <button
            onClick={handleRegister}
            disabled={phoneNumber.length !== 11 || verificationCode.length !== 6 || isLoading}
            className="w-full py-4 rounded-lg bg-gradient-to-r from-blue-600 to-blue-500 text-white font-medium hover:from-blue-700 hover:to-blue-600 disabled:from-gray-300 disabled:to-gray-300 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-500/30 disabled:shadow-none text-base"
          >
            {isLoading ? '注册中...' : '立即注册'}
          </button>

          <div className="mt-6 text-center">
            <span className="text-sm text-gray-600">
              已有账号？
              <button
                className="text-blue-600 hover:text-blue-700 hover:underline ml-1 font-medium"
                onClick={() => {
                  onOpenChange(false);
                  onLoginClick?.();
                }}
              >
                立即登录
              </button>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}