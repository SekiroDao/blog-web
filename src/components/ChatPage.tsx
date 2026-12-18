 import { useState, useRef, useEffect, useCallback } from 'react';
import { Navigation } from './Navigation';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, Smile, Paperclip, MoreVertical, Phone, Video } from 'lucide-react';
import api from '../api';
import { wsManager } from '../utils/websocket';
import { toast } from 'sonner';

interface Message {
  id: string;
  content: string;
  senderId: string;
  timestamp: Date;
  isMine: boolean;
}

// WebSocket消息类型（对应后端ChatMessage类）
interface ChatWebSocketMessage {
  id: number;
  userId: number;
  targetUserId: number;
  content: string;
  createTime: string;
}

// 历史消息数据类型（与WebSocket消息类型相同）
interface ChatMessage {
  id: number;
  userId: number;
  targetUserId: number;
  content: string;
  createTime: string;
}

export default function ChatPage() {
  const { friendId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const friend = location.state?.friend || {
    id: friendId,
    name: '未知用户',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop',
    status: 'offline',
  };

  // 存储头像路径
  const [myAvatar, setMyAvatar] = useState<string>('');
  const [friendAvatar, setFriendAvatar] = useState<string>('');

  const [messages, setMessages] = useState<Message[]>([]);

  const [newMessage, setNewMessage] = useState('');

  // 获取当前登录用户ID
  const getCurrentUserId = (): string => {
    const token = localStorage.getItem('token');
    if (!token) return '';
    
    try {
      // JWT token格式: header.payload.signature
      const payload = token.split('.')[1];
      const decoded = JSON.parse(atob(payload));
      return decoded.userId || decoded.sub || '';
    } catch (error) {
      console.error('❌ 解析Token失败:', error);
      return '';
    }
  };

  // 加载历史消息
  const loadHistoryMessages = useCallback(async (friendId: string) => {
    try {
      console.log(`📜 正在加载与好友 ${friendId} 的历史消息`);
      const response = await api.get('/friend/chat/message', {
        params: { friendId }
      });
      
      console.log(`✅ 历史消息响应:`, JSON.stringify(response.data, null, 2));
      
      // 从 response.data.data 中提取消息列表
      const messagesData = response.data?.data || response.data;
      
      if (Array.isArray(messagesData)) {
        const currentUserId = getCurrentUserId();
        
        console.log('🔍 当前用户ID:', currentUserId, '类型:', typeof currentUserId);
        console.log('🔍 好友ID:', friendId, '类型:', typeof friendId);
        
        // 将后端消息转换为前端Message格式
        // 注意：索引0是最新的消息，需要反转数组
        const convertedMessages: Message[] = messagesData
          .reverse() // 反转数组，使最旧的消息在索引0
          .map((msg: ChatMessage) => {
            // 关键修复：统一转换为字符串比较，避免类型不匹配
            const isMine = String(msg.userId) === String(currentUserId);
            
            console.log('📋 消息数据:', {
              messageId: msg.id,
              userId: msg.userId,
              userId类型: typeof msg.userId,
              targetUserId: msg.targetUserId,
              currentUserId: currentUserId,
              currentUserId类型: typeof currentUserId,
              friendId: friendId,
              isMine: isMine,
              '判断过程': `${String(msg.userId)} === ${String(currentUserId)}`,
              content: msg.content
            });
            
            // 解析 createTime 数组格式: [year, month, day, hour, minute, second, nanosecond]
            const timeArray = msg.createTime;
            let timestamp: Date;
            if (Array.isArray(timeArray) && timeArray.length >= 5) {
              timestamp = new Date(
                timeArray[0],     // year
                timeArray[1] - 1, // month (0-indexed)
                timeArray[2],     // day
                timeArray[3],     // hour
                timeArray[4],     // minute
                timeArray[5] || 0 // second
              );
            } else {
              // 兼容旧格式或非数组格式
              timestamp = new Date(msg.createTime);
            }
            
            return {
              id: String(msg.id),
              content: msg.content,
              senderId: String(msg.userId),
              timestamp: timestamp,
              isMine: isMine,
            };
          });
        
        console.log(`✅ 成功加载 ${convertedMessages.length} 条历史消息`);
        setMessages(convertedMessages);
      } else {
        console.warn('⚠️ 历史消息数据格式不正确');
        setMessages([]);
      }
    } catch (error: any) {
      console.error(`❌ 加载历史消息失败:`, error);
      console.error('错误详情:', error.response?.data || error.message);
      // 加载失败时设置为空数组
      setMessages([]);
    }
  }, []);

  // 监听WebSocket消息
  useEffect(() => {
    const currentUserId = getCurrentUserId();
    
    console.log('🔍 WebSocket监听器 - 当前用户ID:', currentUserId, '类型:', typeof currentUserId);
    
    // 注册消息处理器
    const handleChatMessage = (data: ChatWebSocketMessage) => {
      console.log('💬 收到WebSocket聊天消息:', data);
      
      // 检查消息是否是当前聊天好友发送的
      const messageUserId = String(data.userId);
      const messageTargetUserId = String(data.targetUserId);
      
      // 关键修复：确保类型统一为字符串
      const currentUserIdStr = String(currentUserId);
      const friendIdStr = String(friendId);
      
      // 判断是否应该显示这条消息：
      // 1. 好友发给我的：userId是好友ID，targetUserId是我
      // 2. 我发给好友的：userId是我，targetUserId是好友ID（通过其他设备发送）
      const isMessageForThisChat = 
        (messageUserId === friendIdStr && messageTargetUserId === currentUserIdStr) ||
        (messageUserId === currentUserIdStr && messageTargetUserId === friendIdStr);
      
      if (isMessageForThisChat) {
        // 关键修复：统一类型后比较
        const isMine = messageUserId === currentUserIdStr;
        
        console.log('📋 WebSocket消息解析:', {
          messageUserId,
          messageTargetUserId,
          currentUserId: currentUserIdStr,
          friendId: friendIdStr,
          isMine,
          '判断过程': `${messageUserId} === ${currentUserIdStr}`
        });
        
        // 解析 createTime 数组格式: [year, month, day, hour, minute, second, nanosecond]
        const timeArray = data.createTime;
        let timestamp: Date;
        if (Array.isArray(timeArray) && timeArray.length >= 5) {
          timestamp = new Date(
            timeArray[0],     // year
            timeArray[1] - 1, // month (0-indexed)
            timeArray[2],     // day
            timeArray[3],     // hour
            timeArray[4],     // minute
            timeArray[5] || 0 // second
          );
        } else {
          // 兼容旧格式或非数组格式
          timestamp = new Date(data.createTime);
        }
        
        const newMsg: Message = {
          id: String(data.id),
          content: data.content,
          senderId: messageUserId,
          timestamp: timestamp,
          isMine: isMine,
        };
        
        console.log(`✅ 添加WebSocket消息到列表，isMine: ${isMine}`);
        
        // 使用函数式更新，避免依赖messages导致的闭包问题
        setMessages((prev) => {
          // 检查是否已经存在相同ID的消息（防止重复）
          const exists = prev.some(msg => msg.id === String(data.id));
          if (exists) {
            console.log('⚠️ 消息已存在，跳过添加');
            return prev;
          }
          
          // 如果是自己发送的消息，移除临时消息（temp_开头）
          if (isMine) {
            const withoutTemp = prev.filter(msg => !msg.id.startsWith('temp_'));
            console.log('🔄 移除临时消息，添加真实消息');
            return [...withoutTemp, newMsg];
          }
          
          // 对方的消息直接添加
          return [...prev, newMsg];
        });
      } else {
        console.log('⏭️ 消息不属于当前聊天，忽略');
      }
    };

    // 注册监听器
    wsManager.on('chatMessage', handleChatMessage);
    console.log('🔔 已注册WebSocket聊天消息监听器');

    // 组件卸载时移除监听器
    return () => {
      wsManager.off('chatMessage', handleChatMessage);
      console.log('🔕 已移除WebSocket聊天消息监听器');
    };
  }, [friendId]);

  // 获取双方头像的函数（一次请求获取myAvatar和targetAvatar）
  const fetchAvatars = useCallback(async (friendId: string) => {
    try {
      console.log(`📸 正在获取聊天双方头像，好友ID: ${friendId}`);
      const response = await api.get('/auth/avatar', {
        params: { friendId }
      });
      
      console.log(`✅ 头像完整响应:`, JSON.stringify(response.data, null, 2));
      
      // 从 response.data.data 中提取头像路径
      const data = response.data?.data || response.data;
      
      // 提取 myAvatar 和 targetAvatar
      const myAvatarPath = data?.myAvatar || '';
      const targetAvatarPath = data?.targetAvatar || '';
      
      console.log(`🖼️ 我的头像路径: "${myAvatarPath}"`);
      console.log(`🖼️ 对方头像路径: "${targetAvatarPath}"`);
      
      // 更新状态
      if (myAvatarPath) {
        setMyAvatar(myAvatarPath);
        console.log('✅ 我的头像设置成功');
      } else {
        console.warn('⚠️ 我的头像路径为空');
      }
      
      if (targetAvatarPath) {
        setFriendAvatar(targetAvatarPath);
        console.log('✅ 对方头像设置成功');
      } else {
        console.warn('⚠️ 对方头像路径为空');
      }
      
    } catch (error: any) {
      console.error(`❌ 获取头像失败:`, error);
      console.error('错误详情:', error.response?.data || error.message);
    }
  }, []);

  // 加载历史消息和头像
  useEffect(() => {
    if (friend.id && friend.id !== 'me') {
      console.log('🔍 开始初始化聊天页面，friendId:', friend.id);
      
      // 先加载历史消息，再加载头像（遵循时序规范）
      loadHistoryMessages(friend.id).then(() => {
        // 历史消息加载完成后，再加载头像
        fetchAvatars(friend.id);
      });
    } else {
      console.warn('⚠️ 好友ID无效，无法加载数据');
    }
  }, [friend.id, loadHistoryMessages, fetchAvatars]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if (newMessage.trim()) {
      const messageContent = newMessage;
      setNewMessage(''); // 立即清空输入框

      try {
        console.log('📤 发送消息:', messageContent);
        
        // 1. 乐观更新：先立即在本地显示消息
        const tempMessage: Message = {
          id: `temp_${Date.now()}`, // 临时ID，等待WebSocket返回真实ID或仅作为本地标识
          content: messageContent,
          senderId: getCurrentUserId(),
          timestamp: new Date(),
          isMine: true,
        };
        
        setMessages((prev) => [...prev, tempMessage]);
        
        // 2. 调用后端API发送消息
        await api.post('/friend/chat', {
          targetUserId: friend.id,
          content: messageContent
        });
        
        console.log('✅ 消息发送成功，等待WebSocket推送确认');
        
        // 注意：WebSocket会推送包含真实ID的消息。
        // 如果需要替换临时消息，可以在 WebSocket 监听器中根据内容或临时ID进行匹配替换，
        // 或者简单地让临时消息保留，真实消息随后追加（取决于用户体验偏好）。
        // 当前实现为简单追加，若需去重可进一步优化 WebSocket 处理逻辑。
        
      } catch (error) {
        console.error('❌ 发送消息失败:', error);
        toast.error('消息发送失败，请重试');
        
        // 3. 发送失败时移除临时消息
        setMessages((prev) => prev.filter(msg => !msg.id.startsWith('temp_')));
        // 可选：恢复输入框内容
        // setNewMessage(messageContent); 
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatTime = (date: Date) => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  // 获取头像URL（使用相对路径，由axios baseURL处理）
  const getAvatarUrl = (avatarPath: string, fallbackUrl: string) => {
    if (!avatarPath) {
      console.log('⚠️ 头像路径为空，使用fallback:', fallbackUrl);
      return fallbackUrl;
    }
    // 如果已经是完整URL则直接返回，否则直接使用相对路径（axios会自动拼接baseURL）
    const finalUrl = avatarPath.startsWith('http') ? avatarPath : avatarPath;
    console.log('🖼️ 最终头像URL:', finalUrl);
    return finalUrl;
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navigation />

      {/* Chat Header */}
      <div className="fixed top-16 left-0 right-0 bg-white border-b border-gray-200 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/friends')}
                className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft size={20} />
              </button>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <img
                    src={getAvatarUrl(friendAvatar, friend.avatar)}
                    alt={friend.name}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <span
                    className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                      friend.status === 'online' ? 'bg-green-500' : 'bg-gray-400'
                    }`}
                  ></span>
                </div>
                <div>
                  <h2 className="font-semibold text-gray-900">{friend.name}</h2>
                  <span className="text-xs text-gray-500">
                    {friend.status === 'online' ? '在线' : '离线'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                <Phone size={20} />
              </button>
              <button className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                <Video size={20} />
              </button>
              <button className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                <MoreVertical size={20} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto pt-32 pb-32">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex gap-3 max-w-md ${message.isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                  <img
                    src={message.isMine 
                      ? getAvatarUrl(myAvatar, 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop')
                      : getAvatarUrl(friendAvatar, friend.avatar)
                    }
                    alt=""
                    className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                  />
                  <div className={`flex flex-col ${message.isMine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`px-4 py-3 rounded-2xl ${
                        message.isMine
                          ? 'bg-blue-600 text-white rounded-br-sm'
                          : 'bg-white text-gray-900 rounded-bl-sm border border-gray-200'
                      }`}
                    >
                      <p className="text-sm leading-relaxed">{message.content}</p>
                    </div>
                    <span className="text-xs text-gray-500 mt-1 px-2">
                      {formatTime(message.timestamp)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>

      {/* Message Input */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-end gap-3">
            <button className="p-3 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
              <Smile size={22} />
            </button>
            <button className="p-3 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
              <Paperclip size={22} />
            </button>
            <div className="flex-1">
              <textarea
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="输入消息..."
                rows={1}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all resize-none"
                style={{ maxHeight: '120px' }}
              />
            </div>
            <button
              onClick={handleSendMessage}
              disabled={!newMessage.trim()}
              className="p-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              <Send size={22} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
