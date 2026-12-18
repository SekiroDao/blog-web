import { useState, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import api from '../api';

interface AddFriendModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void; // 成功后刷新好友列表
}

export function AddFriendModal({ open, onOpenChange, onSuccess }: AddFriendModalProps) {
  const [userId, setUserId] = useState('');
  const [nickname, setNickname] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userExists, setUserExists] = useState<boolean | null>(null);

  // 监听userId和nickname的变化，当两者都不为空时自动验证
  useEffect(() => {
    // 当用户ID和昵称都不为空，且还没有验证过时，自动触发验证
    if (userId.trim() && nickname.trim() && userExists === null) {
      const timer = setTimeout(() => {
        validateUser();
      }, 500); // 延迟500ms，避免频繁请求
      
      return () => clearTimeout(timer);
    }
  }, [userId, nickname]);

  // 验证用户是否存在
  const validateUser = async () => {
    if (!userId.trim() || !nickname.trim()) return;
    
    setLoading(true);
    setError(null);
    setUserExists(null);
    
    try {
      // 使用GET请求，通过查询参数传递
      const response = await api.get('/friend/exist', {
        params: { 
          targetUserId: parseInt(userId.trim()),
          nickname: nickname.trim()
        }
      });
      
      // 后端返回Result对象，成功时code通常为200或0
      if (response.data.code === 200 || response.data.code === 0 || response.data.success) {
        setUserExists(true);
        setError(null);
      } else {
        // 用户不存在或其他错误
        setUserExists(false);
        setError(response.data.message || '用户不存在');
      }
    } catch (err: any) {
      // 请求失败，显示错误信息
      setUserExists(false);
      const errorMsg = err.response?.data?.message || err.response?.data?.msg || '验证失败，请重试';
      setError(errorMsg);
      console.error('验证用户失败:', err.response?.data); // 打印完整错误信息方便调试
    } finally {
      setLoading(false);
    }
  };

  // 发送好友请求
  const handleAdd = async () => {
    if (!userId.trim() || !nickname.trim() || !userExists) return;
    
    setLoading(true);
    setError(null);
    
    try {
      // 调用后端API发送好友请求，使用JSON格式
      await api.post('/friend/request', {
        targetUserId: parseInt(userId.trim()),
        nickname: nickname.trim(),
        applyRemark: message.trim() || '你好，我想添加你为好友'
      });
      
      // 成功后的处理
      setUserId('');
      setNickname('');
      setMessage('');
      setUserExists(null);
      setError(null);
      onOpenChange(false);
      onSuccess(); // 刷新好友列表或请求列表
    } catch (err: any) {
      setError(err.response?.data?.message || '发送好友请求失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setUserId('');
    setNickname('');
    setMessage('');
    setUserExists(null);
    setError(null);
    onOpenChange(false);
  };

  const handleUserIdChange = (value: string) => {
    setUserId(value);
    // 清空之前的验证状态
    setUserExists(null);
    setError(null);
  };

  const handleNicknameChange = (value: string) => {
    setNickname(value);
    // 清空之前的验证状态
    setUserExists(null);
    setError(null);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-2xl shadow-2xl w-[90%] max-w-md z-50 focus:outline-none">
          {/* Header */}
          <div className="relative px-8 pt-8 pb-6">
            <Dialog.Title className="text-2xl font-semibold text-gray-900">
              添加好友
            </Dialog.Title>
            <Dialog.Close className="absolute right-6 top-6 text-gray-400 hover:text-gray-600 transition-colors">
              <X size={24} />
            </Dialog.Close>
            <p className="text-sm text-gray-600 mt-2">
              输入用户的ID和昵称,发送好友请求
            </p>
          </div>

          {/* Content */}
          <div className="px-8 pb-8">
            <div className="space-y-5">
              {/* User ID Input */}
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  用户ID
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={userId}
                    onChange={(e) => handleUserIdChange(e.target.value)}
                    placeholder="请输入用户ID"
                    className="flex-1 px-4 py-3 rounded-lg border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-base"
                  />
                  <button
                    onClick={validateUser}
                    disabled={!userId.trim() || !nickname.trim() || loading}
                    className="px-4 py-3 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading && !userExists ? '验证中' : '验证'}
                  </button>
                </div>
                
                {/* 验证状态提示 */}
                {userExists === true && (
                  <p className="text-sm text-green-600 mt-2">✓ 用户存在</p>
                )}
                {error && (
                  <p className="text-sm text-red-600 mt-2">✗ {error}</p>
                )}
              </div>

              {/* Nickname Input */}
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  昵称
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => handleNicknameChange(e.target.value)}
                  placeholder="请输入用户昵称"
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-base"
                />
              </div>

              {/* Request Message Input */}
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  请求语
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="请输入验证信息(选填)"
                  rows={3}
                  maxLength={100}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-base resize-none"
                />
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-gray-500">
                    例如:你好,我在技术交流群看到你的分享
                  </span>
                  <span className="text-xs text-gray-400">
                    {message.length}/100
                  </span>
                </div>
              </div>

              {/* Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleCancel}
                  disabled={loading}
                  className="flex-1 py-3 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  onClick={handleAdd}
                  disabled={!userId.trim() || !nickname.trim() || !userExists || loading}
                  className="flex-1 py-3 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                >
                  {loading && userExists ? '发送中' : '添加'}
                </button>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}