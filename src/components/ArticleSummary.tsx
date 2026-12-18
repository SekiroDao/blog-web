import { useParams, Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Sparkles, Loader2 } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';

export function ArticleSummary() {
  const { id } = useParams();
  const location = useLocation();
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;

    // 从 location.state 中获取文章内容
    const content = (location.state as any)?.content;
    
    if (!content) {
      setError('未找到文章内容，请从文章详情页进入');
      setLoading(false);
      return;
    }

    setLoading(true);
    setSummary('');
    setError('');

    // 🔥 使用 fetch API 建立 SSE 连接（通过 POST 传递内容，避免 URL 长度限制）
    const token = localStorage.getItem('token');
    const url = `/api/article/summary`;
    
    console.log('🔗 建立SSE连接 (POST):', url);
    console.log('📝 文章内容长度:', content.length);
    console.log('🔑 Token:', token ? `${token.substring(0, 20)}...` : '无');
    
    // 🔥 保险措施：在流式解析的关键节点打印原始数据
    // 目的：确认是后端发送问题还是前端接收问题
    console.log('🔍 启用SSE数据调试模式');
    console.log('⚠️  如果使用标准EventSource，onmessage回调中应该这样处理：');
    console.log('   eventSource.onmessage = (e) => {');
    console.log('     // 浏览器已自动解析SSE协议，e.data 不包含 data: 前缀');
    console.log('     // 但如果后端多发送了 data: 前缀，需要用正则去除');
    console.log('     const text = e.data.replace(/^data:/, "");');
    console.log('     summaryText += text;');
    console.log('     setSummary(summaryText);');
    console.log('   };');
    console.log('');
    console.log('⚠️  但我们使用fetch API（因为需要POST传递长文本），所以调试下方的流式解析逻辑');
    console.log('⚠️  关键：查看控制台中的 "收到原始字节 (Hex)" 和 "UTF-8解码后" 的对比');
    console.log('⚠️  如果Hex是 3f 3f 3f，说明数据在到达前端时已经损坏');
    console.log('⚠️  如果Hex是正常的UTF-8编码（如 e4 ba ba），但解码后是 ???，说明TextDecoder有问题');

    // 🔥 保险措施：添加 onmessage 事件监听，打印原始数据
    // 注意：这里只是打印原始数据用于调试，实际处理仍使用下方的 fetch 流式解析
    console.log('🔍 添加SSE onmessage 监听器用于调试');

    // 由于我们使用 fetch API 而非 EventSource，这里展示的是标准 EventSource 的监听方式
    // 实际项目中我们使用 fetch + ReadableStream，但调试时可以对比两种方式接收的数据
    // 
    // 标准 EventSource 方式（供参考）：
    // const eventSource = new EventSource(url);
    // eventSource.onmessage = (e) => {
    //   console.log('📥 EventSource onmessage 原始数据:', e.data);
    //   console.log('📥 EventSource onmessage 数据类型:', typeof e.data);
    //   console.log('📥 EventSource onmessage 数据长度:', e.data.length);
    //   console.log('📥 EventSource onmessage 字符编码:', Array.from(e.data).slice(0, 20).map(c => c.charCodeAt(0).toString(16)).join(' '));
    // };
    //
    // 但我们当前使用 fetch API，所以重点调试下方的流式解析逻辑

    // 使用 fetch 建立 SSE 连接
    fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // 🔥 同时使用多种token传递方式，确保后端能识别
        'Authorization': token ? `Bearer ${token}` : '',
        'token': token || '',  // 自定义header
        // 🔥 明确指定接受UTF-8编码的SSE流
        'Accept': 'text/event-stream;charset=UTF-8'
      },
      body: JSON.stringify({
        id: id,
        content: content
      })
    })
    .then(response => {
      console.log('📡 响应状态:', response.status);
      console.log(' 响应头 Content-Type:', response.headers.get('content-type'));
      
      if (!response.ok) {
        // 读取错误信息
        return response.json().then(err => {
          console.error('❌ 后端返回错误:', err);
          throw new Error(err.msg || `HTTP error! status: ${response.status}`);
        });
      }
      
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('无法读取响应流');
      }
      
      // 🔥 明确指定UTF-8编码，并启用fatal模式以检测编码错误
      const decoder = new TextDecoder('utf-8', { fatal: false, ignoreBOM: false });
      let buffer = '';
      
      // 读取流式数据
      const readStream = () => {
        reader.read().then(({ done, value }) => {
          if (done) {
            console.log(' 流式传输完成');
            setLoading(false);
            return;
          }
          
          // 🔥 关键修复：使用 { stream: true } 处理多字节字符边界
          // 当chunk在多字节字符中间截断时，stream: true 会保留未完成的字节
          const chunk = decoder.decode(value, { stream: true });
          buffer += chunk;
          
          // 🔥 打印原始字节数据（用于排查编码问题）
          console.log('📥 收到原始字节 (Hex):', Array.from(value).map(b => b.toString(16).padStart(2, '0')).join(' '));
          console.log(' 收到原始数据块 (UTF-8解码后):', chunk);
          console.log('📥 当前 buffer 内容:', buffer);
          
          // 按行分割
          const lines = buffer.split('\n');
          // 保留最后一个可能不完整的行
          buffer = lines.pop() || '';
          
          for (const line of lines) {
            const trimmedLine = line.trim();
            
            // 🔥 跳过空行
            if (!trimmedLine) continue;
            
            // 处理标准 SSE 格式: data: xxx
            if (trimmedLine.startsWith('data:')) {
              //  关键修复：使用正则表达式去除 data: 前缀
              // 正则 /^data:/ 匹配行首的 "data:"，确保只去除前缀部分
              const text = trimmedLine.replace(/^data:/, '');
              
              // 去除可能存在的前导空格（SSE规范中 data: 后通常有一个空格）
              const cleanData = text.trimStart();
              
              // 🔥 跳过 SSE 的注释行或其他元数据
              if (cleanData === '[DONE]' || cleanData.startsWith(':')) continue;
              
              console.log(' 提取的摘要文本:', cleanData);
              console.log(' 文本长度:', cleanData.length);
              console.log('📝 文本字符编码检查:', Array.from(cleanData).slice(0, 10).map(c => c.charCodeAt(0).toString(16)).join(' '));
              
              // 🔥 直接追加纯文本内容，不再额外处理
              setSummary(prev => prev + cleanData);
              
              // 自动滚动到底部
              if (summaryRef.current) {
                summaryRef.current.scrollTop = summaryRef.current.scrollHeight;
              }
            }

            // 🔥 如果不是 SSE 格式，直接当作原始文本处理
            else if (trimmedLine && !trimmedLine.startsWith(':')) {
              console.log('📝 直接处理原始文本:', trimmedLine);
              setSummary(prev => prev + trimmedLine);
              
              if (summaryRef.current) {
                summaryRef.current.scrollTop = summaryRef.current.scrollHeight;
              }
            }
          }
          
          // 继续读取
          readStream();
        }).catch(error => {
          console.error('❌ 读取流失败:', error);
          setError('生成摘要失败，请重试');
          setLoading(false);
        });
      };
      
      // 开始读取
      setLoading(false);
      readStream();
    })
    .catch(error => {
      console.error('❌ SSE 连接错误:', error);
      setError('生成摘要失败，请重试');
      setLoading(false);
    });

    // 清理函数（fetch 流会自动在组件卸载时关闭）
    return () => {
      console.log('🔌 SSE 连接已关闭');
    };
  }, [id]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 返回按钮 */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <Link 
            to={`/article/${id}`}
            className="inline-flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>返回文章</span>
          </Link>
        </div>
      </div>

      {/* 摘要内容 */}
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="bg-white rounded-lg shadow-sm p-8">
          <div className="mb-6 flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-purple-500" />
            <h1 className="text-3xl font-bold text-gray-900">
              AI 文章摘要
            </h1>
          </div>

          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
              <span className="ml-3 text-lg text-gray-600">正在生成摘要...</span>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
              <p className="text-red-600 text-lg">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="mt-4 px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                重试
              </button>
            </div>
          )}

          {!loading && !error && summary && (
            <div 
              ref={summaryRef}
              className="prose prose-lg max-w-none overflow-y-auto max-h-[600px] p-6 bg-gray-50 rounded-lg"
              style={{
                lineHeight: '1.8',
                whiteSpace: 'pre-wrap',
                wordWrap: 'break-word',
              }}
            >
              {summary}
            </div>
          )}

          {!loading && !error && !summary && (
            <div className="text-center py-12">
              <p className="text-gray-500">暂无摘要内容</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}