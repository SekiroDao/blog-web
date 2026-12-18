import { Bot, LogIn, UserPlus, User, LogOut } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

interface NavbarProps {
  isLoggedIn: boolean;
  onLoginClick: () => void;
  onRegisterClick: () => void;
  onLogoutClick: () => void;
}

export function Navbar({ 
  isLoggedIn, 
  onLoginClick, 
  onRegisterClick, 
  onLogoutClick 
}: NavbarProps) {
  const navigate = useNavigate();

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* 左侧:Logo和名称 */}
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2">
              <div className="bg-blue-600 text-white px-3 py-1 rounded-lg font-bold text-lg">
                同途
              </div>
              <span className="text-xl font-semibold text-gray-900">交友平台</span>
            </Link>
            
            {/* 导航链接 */}
            <div className="hidden md:flex items-center gap-6">
              <Link 
                to="/" 
                className="text-gray-600 hover:text-blue-600 font-medium transition-colors"
              >
                首页
              </Link>
              {isLoggedIn && (
                <Link 
                  to="/friends" 
                  className="text-gray-600 hover:text-blue-600 font-medium transition-colors"
                >
                  好友
                </Link>
              )}
              <button
                onClick={() => navigate('/ai-assistant')}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all shadow-sm hover:shadow-md"
              >
                <Bot className="w-5 h-5" />
                <span className="font-medium">AI助手</span>
              </button>
            </div>
          </div>

          {/* 右侧：用户操作 */}
          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <>
                <Link 
                  to="/profile" 
                  className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <User className="w-5 h-5" />
                  <span className="hidden sm:inline">个人中心</span>
                </Link>
                <button
                  onClick={onLogoutClick}
                  className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="hidden sm:inline">退出</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={onLoginClick}
                  className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <LogIn className="w-5 h-5" />
                  <span>登录</span>
                </button>
                <button
                  onClick={onRegisterClick}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <UserPlus className="w-5 h-5" />
                  <span>注册</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
