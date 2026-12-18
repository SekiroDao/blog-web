import { useParams, Link, useNavigate } from 'react-router-dom';
import { ThumbsUp, MessageCircle, Share2, Bookmark, ArrowLeft, User as UserIcon, Sparkles, Eye } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { useState, useEffect } from 'react';
import api from '../api';

// 文章详情接口
interface ArticleDetailData {
  id: string;
  title: string;
  description: string;
  image: string;
  author: string;
  authorAvatar: string;
  authorBio: string;
  date: string;
  readTime: string;
  likes: number;
  comments: number;
  viewCount: number;
  category: string;
  content: string;
}

// 评论接口
interface Comment {
  id: number;
  author: string;
  avatar: string;
  content: string;
  date: string;
  likes: number;
}

// 相关文章接口
interface RelatedArticle {
  id: string;
  title: string;
  image: string;
}


export function ArticleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [article, setArticle] = useState<ArticleDetailData | null>(null);
  const [liked, setLiked] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentContent, setCommentContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [relatedArticles, setRelatedArticles] = useState<RelatedArticle[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(true);
  const [authorArticleCount, setAuthorArticleCount] = useState(0);

  const handleGenerateSummary = () => {
    if (id && article?.content) {
      navigate(`/article/${id}/summary`, { state: { content: article.content } });
    }
  };

  useEffect(() => {
    if (id) {
      // 只有真正的 F5 才走 fresh。用 sessionStorage 打标不行：标记置上后再也不清，
      // 同一标签页里后续从首页点进来也会被判成刷新，浏览量从此不再涨
      const navEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const isPageRefresh = navEntry?.type === 'reload';

      // 刷新时访问 /article/fresh，正常进入使用 /article/getArticle
      const apiUrl = isPageRefresh ? '/article/fresh' : '/article/getArticle';

      console.log(`页面${isPageRefresh ? '刷新' : '正常进入'}，调用接口: ${apiUrl}`);

      // 从后端API获取文章详情
      api.get(apiUrl, {
        params: { id: id }
      })
        .then((response: any) => {
          console.log('获取文章详情成功:', response);
          if (response.data && response.data.code === 200 && response.data.data) {
            const articleData = response.data.data;
            // 处理createTime数组，转换为日期字符串
            let dateStr = '';
            if (articleData.createTime && Array.isArray(articleData.createTime)) {
              const [year, month, day, hour, minute, second] = articleData.createTime;
              dateStr = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')} ${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:${second.toString().padStart(2, '0')}`;
            } else {
              dateStr = new Date().toISOString().split('T')[0];
            }
            
            // 构建文章详情数据
            const formattedArticle: ArticleDetailData = {
              id: articleData.id?.toString() || id,
              title: articleData.title || '无标题',
              description: articleData.description || `这是一篇关于${articleData.title || '未知主题'}的文章`,
              image: articleData.image || 'https://via.placeholder.com/800x400?text=No+Image',
              author: articleData.nickname || '未知作者',
              authorAvatar: articleData.avatar || 'https://via.placeholder.com/100?text=Author',
              authorBio: articleData.authorBio || '暂无作者简介',
              date: dateStr,
              readTime: Math.floor((articleData.content?.length || 0) / 500) + ' 分钟',
              likes: articleData.likeCount || 0,
              comments: articleData.commentCount || 0,
              viewCount: articleData.viewCount || 0,
              category: articleData.type || '技术',
              content: articleData.content || '<p>暂无文章内容</p>',
            };
            setArticle(formattedArticle);
            
            // 处理作者文章数量
            setAuthorArticleCount(articleData.articleNum || 0);
            
            // 处理推荐文章
            if (articleData.recommendedArticles && Array.isArray(articleData.recommendedArticles)) {
              // 提取需要的字段：id、title、image
              const formattedRelated: RelatedArticle[] = articleData.recommendedArticles.map((item: any) => ({
                id: item.id?.toString() || '',
                title: item.title || '无标题',
                image: item.image || 'https://via.placeholder.com/400x300?text=No+Image'
              }));
              setRelatedArticles(formattedRelated);
            } else {
              setRelatedArticles([]);
            }
          }
        })
        .catch(error => {
          console.error('获取文章详情失败:', error);
          // 使用默认文章数据
          const defaultArticle: ArticleDetailData = {
            id: id,
            title: '文章未找到',
            description: '抱歉，该文章不存在或已被删除。',
            image: 'https://via.placeholder.com/800x400?text=Article+Not+Found',
            author: '系统',
            authorAvatar: 'https://via.placeholder.com/100?text=System',
            authorBio: '系统默认数据',
            date: new Date().toISOString().split('T')[0],
            readTime: '0 分钟',
            likes: 0,
            comments: 0,
            viewCount: 0,
            category: '技术',
            content: '<p>文章未找到，请返回首页查看其他文章。</p>',
          };
          setArticle(defaultArticle);
        })
        .finally(() => {
          setLoading(false);
          setRelatedLoading(false);
        });
    }
  }, [id]);

  // 格式化评论日期
  const formatCommentDate = (createTime: any) => {
    if (Array.isArray(createTime) && createTime.length >= 3) {
      const [year, month, day] = createTime;
      return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
    }
    return new Date().toISOString().split('T')[0];
  };

  // 获取评论列表
  useEffect(() => {
    if (id) {
      setCommentsLoading(true);
      // 使用 /article/comment GET 请求获取评论列表，携带 articleId
      api.get('/article/comment', {
        params: { articleId: id }
      })
        .then((response: any) => {
          console.log('获取评论列表成功:', response);
          if (response.data && response.data.code === 200 && Array.isArray(response.data.data)) {
            // 转换评论数据格式
            const formattedComments: Comment[] = response.data.data.map((item: any) => ({
              id: item.commentId || Date.now(),
              author: item.nickname || '未知用户',
              avatar: item.avatar || '',
              content: item.content || '',
              date: item.updateTime ? formatCommentDate(item.updateTime) : new Date().toISOString().split('T')[0],
              likes: item.likeCount || 0
            }));
            setComments(formattedComments);
          }
        })
        .catch(error => {
          console.error('获取评论列表失败:', error);
          // 失败时使用空数组
          setComments([]);
        })
        .finally(() => {
          setCommentsLoading(false);
        });
    }
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg text-gray-600">加载中...</p>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">文章未找到</h2>
          <Link to="/" className="text-blue-600 hover:underline">返回首页</Link>
        </div>
      </div>
    );
  }

  const handleSubmitComment = async () => {
    if (!commentContent.trim() || !id) return;
    
    setSubmitting(true);
    try {
      const response = await api.post('/article/comment', {
        content: commentContent.trim(),
        articleId: id
      });
      
      if (response.data && response.data.code === 200) {
        // 发布成功，清空输入框
        setCommentContent('');
        // 评论成功后自动刷新页面
        window.location.reload();
      } else {
        alert('评论发布失败，请重试');
      }
    } catch (error) {
      console.error('发布评论失败:', error);
      alert('评论发布失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  // 处理点赞功能
  const handleLike = async () => {
    if (!id || !article) return;
    
    try {
      // 获取用户ID
      const userId = localStorage.getItem('userId');
      
      // 调用点赞接口，携带用户ID在请求头中
      const response = await api.post(`/article/like/${id}`, {}, {
        headers: {
          userId: userId
        }
      });
      
      console.log('点赞响应:', response);
      
      if (response.data && response.data.code === 200) {
        // 获取返回的布尔值
        const isLiked = response.data.data;
        setLiked(isLiked);
        // 更新点赞数
        if (isLiked) {
          // 点赞成功，点赞数加1
          setArticle(prev => prev ? { ...prev, likes: prev.likes + 1 } : prev);
        } else {
          // 取消点赞，点赞数减1
          setArticle(prev => prev ? { ...prev, likes: Math.max(0, prev.likes - 1) } : prev);
        }
      } else {
        alert('操作失败，请重试');
      }
    } catch (error) {
      console.error('点赞操作失败:', error);
      alert('操作失败，请重试');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 返回按钮 */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <Link 
            to="/" 
            className="inline-flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>返回首页</span>
          </Link>
        </div>
      </div>

      {/* 文章头部 */}
      <div className="bg-white">
        <div className="max-w-4xl mx-auto px-6 py-12">
          <div className="mb-6 flex items-center justify-between">
            <span className="inline-block bg-blue-100 text-blue-600 px-4 py-1 rounded-full text-sm font-medium">
              {article.category}
            </span>
            <button
              onClick={handleGenerateSummary}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg hover:from-purple-600 hover:to-blue-600 transition-all shadow-md hover:shadow-lg"
            >
              <Sparkles className="w-5 h-5" />
              <span>生成文章摘要</span>
            </button>
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-6 leading-tight">
            {article.title}
          </h1>
          <div className="flex items-center gap-6 text-gray-600">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gray-200 overflow-hidden">
                <ImageWithFallback 
                  src={article.authorAvatar} 
                  alt={article.author}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <div className="font-medium text-gray-900">{article.author}</div>
                <div className="text-sm text-gray-500">{article.date} · {article.readTime}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 主要内容区域 */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* 左侧：文章内容 */}
          <div className="lg:col-span-2">
            <article className="bg-white rounded-lg shadow-sm overflow-hidden">
              {/* 封面图 */}
              <div className="w-full h-96 overflow-hidden">
                <ImageWithFallback
                  src={article.image}
                  alt={article.title}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* 文章正文 */}
              <div className="p-8">
                <div 
                  className="prose prose-lg max-w-none"
                  dangerouslySetInnerHTML={{ __html: article.content }}
                  style={{
                    lineHeight: '1.8',
                  }}
                />

                {/* 互动按钮 */}
                <div className="mt-12 pt-8 border-t border-gray-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <button 
                        onClick={handleLike}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                          liked 
                            ? 'bg-blue-50 text-blue-600' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        <ThumbsUp className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
                        <span>{article.likes}</span>
                      </button>
                      <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors">
                        <MessageCircle className="w-5 h-5" />
                        <span>{article.comments}</span>
                      </button>
                      <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 text-gray-600">
                        <Eye className="w-5 h-5" />
                        <span>{article.viewCount}</span>
                      </div>
                      <button 
                        onClick={handleGenerateSummary}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-purple-100 to-blue-100 text-purple-600 hover:from-purple-200 hover:to-blue-200 transition-all"
                      >
                        <Sparkles className="w-5 h-5" />
                        <span>生成摘要</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => setBookmarked(!bookmarked)}
                        className={`p-2 rounded-lg transition-all ${
                          bookmarked 
                            ? 'bg-blue-50 text-blue-600' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        <Bookmark className={`w-5 h-5 ${bookmarked ? 'fill-current' : ''}`} />
                      </button>
                      <button className="p-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors">
                        <Share2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </article>

            {/* 评论区 */}
            <div className="mt-8 bg-white rounded-lg shadow-sm p-8">
              <h3 className="text-2xl font-semibold text-gray-800 mb-6">
                评论 ({comments.length})
              </h3>

              {/* 评论输入框 */}
              <div className="mb-8">
                <textarea
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  rows={4}
                  placeholder="写下你的评论..."
                  value={commentContent}
                  onChange={(e) => setCommentContent(e.target.value)}
                />
                <div className="mt-3 flex justify-end">
                  <button 
                    className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                    onClick={handleSubmitComment}
                    disabled={submitting || !commentContent.trim()}
                  >
                    {submitting ? '发布中...' : '发表评论'}
                  </button>
                </div>
              </div>

              {/* 评论列表 */}
              <div className="space-y-6">
                {commentsLoading ? (
                  <div className="text-center py-8">
                    <p className="text-gray-600">加载评论中...</p>
                  </div>
                ) : comments.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-600">暂无评论，快来发表第一条评论吧！</p>
                  </div>
                ) : (
                  comments.map((comment) => (
                    <div key={comment.id} className="flex gap-4">
                      <div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden flex-shrink-0">
                        {comment.avatar ? (
                          <ImageWithFallback
                            src={comment.avatar}
                            alt={comment.author}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <UserIcon className="w-full h-full p-2 text-gray-400" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-gray-900">{comment.author}</span>
                          <span className="text-sm text-gray-500">{comment.date}</span>
                        </div>
                        <p className="text-gray-700 mb-2">{comment.content}</p>
                        <button className="text-sm text-gray-500 hover:text-blue-600 transition-colors">
                          <ThumbsUp className="w-4 h-4 inline mr-1" />
                          {comment.likes}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* 右侧：作者信息和相关文章 */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-6">
              {/* 作者卡片 */}
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">关于作者</h3>
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-16 h-16 rounded-full bg-gray-200 overflow-hidden">
                    <ImageWithFallback
                      src={article.authorAvatar}
                      alt={article.author}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">{article.author}</div>
                    <div className="text-sm text-gray-500">{authorArticleCount} 篇文章</div>
                  </div>
                </div>
                <p className="text-gray-600 text-sm mb-4">{article.authorBio}</p>
                <button className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                  关注作者
                </button>
              </div>

              {/* 相关文章 */}
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">相关推荐</h3>
                {relatedLoading ? (
                  <div className="text-center py-4">
                    <p className="text-gray-500 text-sm">加载中...</p>
                  </div>
                ) : relatedArticles.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="text-gray-500 text-sm">暂无相关推荐</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {relatedArticles.map((item) => (
                      <Link 
                        key={item.id} 
                        to={`/article/${item.id}`}
                        className="flex gap-3 group"
                      >
                        <div className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0">
                          <ImageWithFallback
                            src={item.image}
                            alt={item.title}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                          />
                        </div>
                        <div className="flex-1">
                          <h4 className="text-sm font-medium text-gray-800 group-hover:text-blue-600 transition-colors line-clamp-2">
                            {item.title}
                          </h4>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}