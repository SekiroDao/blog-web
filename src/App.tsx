import { useState, useEffect, useRef, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Navbar } from './components/Navbar';
import { IntroSection } from './components/IntroSection';
import { ArticleCard } from './components/ArticleCard';
import { LoginModal } from './components/LoginModal';
import { ArticleDetail } from './components/ArticleDetail';
import { ArticleSummary } from './components/ArticleSummary';
import Profile from './components/Profile';
import { PhoneRegistrationModal } from './components/PhoneRegistrationModal';
import { AccountPasswordSetup } from './components/AccountPasswordSetup';
import { NewArticlePage } from './components/NewArticlePage';
import FriendsPage from './components/FriendsPage';
import ChatPage from './components/ChatPage';
import AIAssistantPage from './components/AIAssistantPage';
import api from './api';
import { wsManager } from './utils/websocket';
import { hasValidSession, isTokenValid } from './utils/auth';

interface Article {
  id: string;
  title: string;
  description: string;
  image: string;
  author: string;
  date: string;
  likes: number;
  comments: number;
  viewCount: number;
  isLiked: boolean;
}

// 路由守卫必须定义在组件外：写在 App 渲染体内的话每次渲染都是一个新的组件类型，
// App 一 setState 就会让被包裹的页面整个卸载重建，聊天记录和表单状态全丢
function ProtectedRoute({ isLoggedIn, children }: { isLoggedIn: boolean; children: ReactNode }) {
  if (!isLoggedIn) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [articles, setArticles] = useState<Article[]>([]);
  const [fabMenuOpen, setFabMenuOpen] = useState(false);
  const fabContainerRef = useRef<HTMLDivElement>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(() => hasValidSession());
  const [isLoginModalOpen, setLoginModalOpen] = useState(false);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isAccountPasswordSetupOpen, setIsAccountPasswordSetupOpen] = useState(false);
  const [registerPhoneForPasswordStep, setRegisterPhoneForPasswordStep] = useState<
    string | undefined
  >();

  // 页面加载时，如果有token则建立WebSocket连接
  useEffect(() => {
    if (isTokenValid() && !wsManager.isConnected()) {
      wsManager.reset();
      wsManager.connect();
      console.log('🔌 页面初始化：建立 WebSocket 连接');
    }
  }, []);

  // axios 401 清空 localStorage 后同步 UI，避免仍显示「已登录」
  useEffect(() => {
    const onAuthCleared = () => setIsLoggedIn(false);
    window.addEventListener('blog-auth-cleared', onAuthCleared);
    return () => window.removeEventListener('blog-auth-cleared', onAuthCleared);
  }, []);

  // /login 无对应页面时中间区域空白；重定向到首页并打开登录弹窗
  useEffect(() => {
    const s = location.state as { showLogin?: boolean } | undefined;
    if (s?.showLogin) {
      setLoginModalOpen(true);
      navigate('/', { replace: true, state: {} });
    }
  }, [location.state, navigate]);

  // 仅「未登录且本地仍有注册半途数据」时补开设密弹窗；已登录则清理残留，避免每次刷新都弹
  useEffect(() => {
    const loggedIn = hasValidSession();
    if (loggedIn) {
      localStorage.removeItem('registerPhone');
      localStorage.removeItem('registerCode');
      return;
    }
    const hasRegisterData =
      localStorage.getItem('registerPhone') && localStorage.getItem('registerCode');
    if (hasRegisterData) {
      setRegisterPhoneForPasswordStep(localStorage.getItem('registerPhone') || undefined);
      setIsAccountPasswordSetupOpen(true);
    }
  }, []);

  // 获取文章列表
  useEffect(() => {
    if (location.pathname === '/') {
      api.get('/article')
        .then((response: any) => {
          if (response.data?.code === 200 && Array.isArray(response.data.data)) {
            const mappedArticles: Article[] = response.data.data.map((item: any) => {
              const [year, month, day, hour, minute, second] = item.createTime;
              const dateStr = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')} ${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:${second.toString().padStart(2, '0')}`;
              return {
                id: item.id.toString(),
                title: item.title,
                description: `这是一篇关于${item.title}的文章，包含详细的内容和实践经验。`,
                image: item.image || `https://picsum.photos/800/600?random=${item.id}`,
                author: '未知作者',
                date: dateStr,
                likes: item.likeCount,
                comments: item.commentCount,
                viewCount: item.viewCount,
                isLiked: item.isLiked === true
              };
            });
            setArticles(mappedArticles);
          } else {
            const defaultArticles: Article[] = Array.from({ length: 2 }, (_, index) => ({
              id: (index + 1).toString(),
              title: `默认文章 ${index + 1}`,
              description: '这是一篇默认文章。',
              image: `https://picsum.photos/800/600?random=${index}`,
              date: '2024-01-01',
              author: '系统',
              likes: 100 + index * 50,
              comments: 20 + index * 10,
              viewCount: 300 + index * 100,
              isLiked: false
            }));
            setArticles(defaultArticles);
          }
        })
        .catch((error) => {
          // 如果是401错误（未登录），不弹窗，使用默认文章
          if (error.response?.status === 401) {
            console.log('未登录，使用默认文章列表');
          } else {
            console.error('获取文章列表失败:', error);
          }
          const defaultArticles: Article[] = Array.from({ length: 2 }, (_, index) => ({
            id: (index + 1).toString(),
            title: `默认文章 ${index + 1}`,
            description: '这是一篇默认文章。',
            image: `https://picsum.photos/800/600?random=${index}`,
            date: '2024-01-01',
            author: '系统',
            likes: 100 + index * 50,
            comments: 20 + index * 10,
            viewCount: 300 + index * 100,
            isLiked: false
          }));
          setArticles(defaultArticles);
        });
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!fabMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (fabContainerRef.current?.contains(e.target as Node)) return;
      setFabMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [fabMenuOpen]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Toaster richColors position="top-center" />
      <Navbar
        isLoggedIn={isLoggedIn}
        onLoginClick={() => setLoginModalOpen(true)}
        onRegisterClick={() => setIsRegisterModalOpen(true)}
        onLogoutClick={() => {
          setIsLoggedIn(false);
          localStorage.removeItem('isLoggedIn');
          localStorage.removeItem('token');
          localStorage.removeItem('userInfo');
          localStorage.removeItem('userId');
          localStorage.removeItem('registerPhone');
          localStorage.removeItem('registerCode');
          setIsAccountPasswordSetupOpen(false);
          
          // 退出登录时关闭 WebSocket 连接
          wsManager.disconnect();
          console.log('🔌 WebSocket 连接已关闭');
        }}
      />

      {/* 登录弹窗 */}
      <LoginModal
  isOpen={isLoginModalOpen}
  onClose={() => setLoginModalOpen(false)}
  onLogin={() => {
    setIsLoggedIn(true);
    setLoginModalOpen(false);
  }}
  onRegisterClick={() => {
    setLoginModalOpen(false);
    setIsRegisterModalOpen(true);
  }}
/>

{/* 手机号注册弹窗 */}
<PhoneRegistrationModal
  open={isRegisterModalOpen}
  onOpenChange={setIsRegisterModalOpen}
  onLoginClick={() => {
    setIsRegisterModalOpen(false);
    setLoginModalOpen(true);
  }}
  // 🔴 正确的成功回调，没有作用域错误
  onVerifySuccess={({ phone }) => {
    setIsRegisterModalOpen(false);
    setRegisterPhoneForPasswordStep(phone);
    setIsAccountPasswordSetupOpen(true);
  }}
/>

      {/* 设置账号密码弹窗 —— 现在完全正常！ */}
      <AccountPasswordSetup
        open={isAccountPasswordSetupOpen}
        onOpenChange={(open) => {
          setIsAccountPasswordSetupOpen(open);
          if (!open) setRegisterPhoneForPasswordStep(undefined);
        }}
        phoneNumber={
          registerPhoneForPasswordStep ||
          localStorage.getItem('registerPhone') ||
          undefined
        }
      />

      {/* 路由 */}
      <Routes>
        <Route
          path="/login"
          element={<Navigate to="/" replace state={{ showLogin: true }} />}
        />
        <Route path="/" element={
          <>
            <IntroSection />
            <section className="py-12">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {articles.map((article) => (
                    <Link key={article.id} to={`/article/${article.id}`} className="block">
                      <ArticleCard
                        id={article.id}
                        title={article.title}
                        description={article.description}
                        image={article.image}
                        author={article.author}
                        date={article.date}
                        likes={article.likes}
                        comments={article.comments}
                        viewCount={article.viewCount}
                        isLiked={article.isLiked}
                      />
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          </>
        } />
        <Route path="/article/new" element={
          <ProtectedRoute isLoggedIn={isLoggedIn}>
            <NewArticlePage />
          </ProtectedRoute>
        } />
        <Route path="/article/:id" element={<ArticleDetail />} />
        <Route path="/article/:id/summary" element={<ArticleSummary />} />
        <Route path="/profile" element={
          <ProtectedRoute isLoggedIn={isLoggedIn}>
            <Profile />
          </ProtectedRoute>
        } />
        <Route path="/friends" element={
          <ProtectedRoute isLoggedIn={isLoggedIn}>
            <FriendsPage />
          </ProtectedRoute>
        } />
        <Route path="/chat/:friendId" element={
          <ProtectedRoute isLoggedIn={isLoggedIn}>
            <ChatPage />
          </ProtectedRoute>
        } />
        <Route path="/ai-assistant" element={
          <ProtectedRoute isLoggedIn={isLoggedIn}>
            <AIAssistantPage />
          </ProtectedRoute>
        } />
      </Routes>

      {location.pathname !== '/article/new' && (
        <div ref={fabContainerRef} className="fixed bottom-8 right-8 z-50 flex flex-col items-end gap-0">
          {fabMenuOpen && (
            <div className="mb-3 min-w-[10rem] rounded-lg border border-gray-200 bg-white py-1 shadow-xl">
              <button
                type="button"
                className="w-full px-4 py-3 text-left text-sm font-medium text-gray-800 hover:bg-gray-50 transition-colors"
                onClick={() => {
                  setFabMenuOpen(false);
                  navigate('/article/new');
                }}
              >
                新增文章
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setFabMenuOpen((open) => !open)}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-full p-4 shadow-lg hover:shadow-xl transition-all duration-300 group"
            aria-expanded={fabMenuOpen}
            aria-haspopup="menu"
            aria-label="打开操作菜单"
          >
            <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform duration-300" />
          </button>
        </div>
      )}
    </div>
  );
}