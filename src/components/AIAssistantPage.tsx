import { useState, useRef, useEffect } from 'react';
import { Navigation } from '../components/Navigation';
import { ArrowLeft, Send, Trash2, Bot, User, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router';

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: Date;
  isStreaming?: boolean; // 标记是否正在流式输出
}

export default function AIAssistantPage() {
  const navigate = useNavigate();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const currentStreamingMessageId = useRef<string | null>(null);
  const hasInitialized = useRef(false); // 标记是否已初始化

  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // 获取开场白
  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    const fetchRemarks = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch('/agent/remarks', {
          method: 'GET',
          headers: {
            Authorization: token ? `Bearer ${token}` : '',
            token: token || '',
          },
        });

        if (!response.ok) {
          throw new Error('获取开场白失败');
        }

        const result = await response.json();
        console.log(' 获取开场白成功:', result);

        // 根据规范，从 response.data.data 提取数据
        const remarks = result.data || result.data?.data || '你好！我是AI助手，很高兴为您服务。';

        setMessages([
          {
            id: '1',
            content: remarks,
            sender: 'ai',
            timestamp: new Date(),
          },
        ]);
      } catch (error) {
        console.error('❌ 获取开场白失败:', error);
        // 使用默认开场白
        setMessages([
          {
            id: '1',
            content: '你好！我是AI助手，很高兴为您服务。',
            sender: 'ai',
            timestamp: new Date(),
          },
        ]);
      }
    };

    fetchRemarks();
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (overrideContent?: string) => {
    const contentToSend = (overrideContent ?? newMessage).trim();
    if (!contentToSend || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: contentToSend,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const userContent = contentToSend;
    setNewMessage('');
    setIsLoading(true);

    // 创建一个空的AI消息用于流式更新
    const aiMessageId = (Date.now() + 1).toString();
    currentStreamingMessageId.current = aiMessageId;

    setMessages((prev) => [
      ...prev,
      {
        id: aiMessageId,
        content: '',
        sender: 'ai',
        timestamp: new Date(),
        isStreaming: true,
      },
    ]);

    let accumulatedContent = '';

    const updateAiMessage = (isStreaming: boolean) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiMessageId
            ? { ...msg, content: accumulatedContent, isStreaming }
            : msg
        )
      );
    };

    try {
      const token = localStorage.getItem('token');
      const url = '/agent/chat';

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
          token: token || '',
          Accept: 'text/event-stream;charset=UTF-8',
        },
        body: JSON.stringify({
          content: userContent,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ msg: '请求失败' }));
        throw new Error(error.msg || `HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('无法读取响应流');
      }

      // 返回 true 表示收到 [DONE]，流结束
      const handleLine = (line: string): boolean => {
        const trimmedLine = line.trim();
        if (!trimmedLine || trimmedLine.startsWith(':') || !trimmedLine.startsWith('data:')) {
          return false;
        }

        // Java 透传时 SseEmitter 会给 Python 原始 SSE 文本再包一层 data: 前缀，需要全部剥掉
        let payload = trimmedLine;
        while (payload.startsWith('data:')) {
          payload = payload.slice('data:'.length).trim();
        }
        if (!payload) return false;

        // [DONE] 是结束标记，不是 JSON，必须在解析前特判
        if (payload === '[DONE]') return true;

        let obj: any;
        try {
          obj = JSON.parse(payload);
        } catch {
          console.warn('⚠️ 无法解析的 SSE 负载，已跳过:', payload);
          return false;
        }

        // Python 报错会作为一条普通 SSE 事件透传过来
        if (obj.error) {
          throw new Error(
            typeof obj.error === 'string' ? obj.error : obj.error.message || '生成回复失败'
          );
        }

        if (typeof obj.content === 'string') {
          accumulatedContent += obj.content;
          updateAiMessage(true);
        }

        return false;
      };

      try {
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          let streamDone = false;
          for (const line of lines) {
            if (handleLine(line)) {
              streamDone = true;
              break;
            }
          }
          if (streamDone) break;
        }

        if (buffer.trim()) handleLine(buffer);
      } finally {
        reader.cancel().catch(() => {});
      }

      updateAiMessage(false);
    } catch (error: any) {
      console.error('❌ SSE 连接错误:', error);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiMessageId
            ? {
                ...msg,
                content: accumulatedContent || error.message || '生成回复失败，请重试',
                isStreaming: false,
              }
            : msg
        )
      );
    } finally {
      setIsLoading(false);
      currentStreamingMessageId.current = null;
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: '1',
        content: '对话已清空。我是AI助手，有什么我可以帮助您的吗？',
        sender: 'ai',
        timestamp: new Date(),
      },
    ]);
  };

  const formatTime = (date: Date) => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex flex-col">
      <Navigation />

      <div className="fixed top-16 left-0 right-0 bg-white/80 backdrop-blur-md border-b border-gray-200 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/')}
                className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft size={20} />
              </button>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                  <Bot size={20} className="text-white" />
                </div>
                <div>
                  <h2 className="font-semibold text-gray-900">AI助手</h2>
                  <span className="text-xs text-green-600">在线服务中</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleClearChat}
              className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <Trash2 size={18} />
              <span>清空对话</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pt-32 pb-32">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="space-y-6">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex gap-3 max-w-2xl ${message.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  {message.sender === 'ai' ? (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                      <Bot size={20} className="text-white" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                      <User size={20} className="text-gray-600" />
                    </div>
                  )}
                  <div className={`flex flex-col ${message.sender === 'ai' ? 'items-start' : 'items-end'}`}>
                    <div
                      className={`px-5 py-3 rounded-2xl ${
                        message.sender === 'ai'
                          ? 'bg-white text-gray-900 rounded-tl-sm shadow-md border border-gray-100'
                          : 'bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-tr-sm shadow-md'
                      }`}
                    >
                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {message.content}
                        {message.isStreaming && (
                          <Loader2 className="inline-block w-4 h-4 ml-2 animate-spin" />
                        )}
                      </p>
                    </div>
                    <span className="text-xs text-gray-500 mt-1 px-2">
                      {formatTime(message.timestamp)}
                    </span>
                  </div>
                </div>
              </div>
            ))}

            {messages.length === 1 && (
              <div className="flex justify-start">
                <div className="flex gap-3 max-w-2xl flex-row">
                  <div className="w-10 h-10 flex-shrink-0" />
                  <button
                    onClick={() => handleSendMessage('帮我规划一段旅行计划')}
                    className="px-4 py-2.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors text-left"
                  >
                    要不要我帮你规划一下旅行计划
                  </button>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-gray-200 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <textarea
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="输入您的问题..."
                rows={1}
                disabled={isLoading}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all resize-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                style={{ maxHeight: '120px' }}
              />
            </div>
            <button
              onClick={() => handleSendMessage()}
              disabled={!newMessage.trim() || isLoading}
              className="p-3 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-xl hover:from-blue-700 hover:to-blue-600 disabled:from-gray-300 disabled:to-gray-300 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
            >
              {isLoading ? <Loader2 size={22} className="animate-spin" /> : <Send size={22} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
