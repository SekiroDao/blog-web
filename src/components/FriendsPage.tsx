import { useState, useEffect, useRef } from 'react';
import { Navigation } from './Navigation';
import { AddFriendModal } from './AddFriendModal';
import { FriendRequestsList, FriendRequest } from './FriendRequestsList';
import { UserPlus, MessageCircle, MoreVertical, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import wsManager from '../utils/websocket';
import { toast } from 'sonner';
import api from '../api';

// 后端返回的好友数据结构
interface FriendResponse {
  friendId: number;
  nickname: string;
  status?: number; // 可能为null
  avatar?: string; // 可能为null
  lastMessage?: string; // 可能为null
  lastMessageTime?: string; // 可能为null
}

interface Friend {
  id: string;
  name: string;
  avatar: string;
  status: 'online' | 'offline';
  lastMessage?: string;
  lastMessageTime?: string;
}

// 后端返回的好友请求数据结构（根据图片）
interface FriendApplyResponse {
  id: number;
  applyUserId: number;
  applyUserNickname: string;
  applyUserAvatar?: string;
  applyRemark?: string;
  applyStatus: number;
  createTime: number[]; // [年, 月, 日, 时, 分, 秒, 毫秒]
}

// 时间格式化工具函数：将日期转换为相对时间（刚刚/X分钟前/X小时前/X天前）
const formatRelativeTime = (date: Date): string => {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (seconds < 60) {
    return '刚刚';
  } else if (minutes < 60) {
    return `${minutes}分钟前`;
  } else if (hours < 24) {
    return `${hours}小时前`;
  } else if (days < 30) {
    return `${days}天前`;
  } else {
    // 超过30天显示具体日期
    return date.toLocaleDateString('zh-CN');
  }
};

export default function FriendsPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'friends' | 'requests'>('friends');
  const [isAddFriendModalOpen, setIsAddFriendModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [friends, setFriends] = useState<Friend[]>([]);

  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [requestCount, setRequestCount] = useState(0); // 好友请求数量
  const [friendCount, setFriendCount] = useState(0); // 好友数量
  const [isLoadingRequests, setIsLoadingRequests] = useState(false); // 标记是否正在加载
  
  // 标记是否已经完成首次HTTP状态加载
  const hasLoadedStatusFromHttp = useRef(false);
  
  // 缓存相关变量
  let requestCache: any = null;
  let lastRequestTime = 0;
  const CACHE_DURATION = 5000; // 5秒缓存

  // 加载好友请求数据（统一管理，包含防抖和缓存）
  const loadFriendRequests = async (shouldLoadList: boolean = false) => {
    const now = Date.now();
    
    // 防抖：如果距离上次请求不到 CACHE_DURATION，且有缓存，直接使用缓存
    if (requestCache && (now - lastRequestTime) < CACHE_DURATION) {
      console.log('使用缓存数据，跳过重复请求');
      if (shouldLoadList) {
        const list = requestCache.data?.list || [];
        const requests: FriendRequest[] = list.map((item: FriendApplyResponse) => {
          const createDate = new Date(
            item.createTime[0],
            item.createTime[1] - 1,
            item.createTime[2],
            item.createTime[3],
            item.createTime[4],
            item.createTime[5]
          );
          return {
            id: item.id.toString(),
            userId: item.applyUserId.toString(),
            nickname: item.applyUserNickname,
            avatar: item.applyUserAvatar || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop',
            message: item.applyRemark,
            timestamp: formatRelativeTime(createDate)
          };
        });
        setFriendRequests(requests);
      }
      // 总是更新count
      if (requestCache.data?.count !== undefined) {
        setRequestCount(requestCache.data.count);
      }
      return;
    }

    // 防止并发请求
    if (isLoadingRequests) {
      console.log('请求正在进行中，跳过重复请求');
      return;
    }

    try {
      setIsLoadingRequests(true);
      const response = await api.get('/friend/request/list');
      const responseData = response.data;
      
      // 缓存数据
      requestCache = responseData;
      lastRequestTime = now;
      
      // 总是更新count
      if (responseData?.data?.count !== undefined) {
        setRequestCount(responseData.data.count);
      }
      
      // 如果需要加载列表
      if (shouldLoadList) {
        const list = responseData?.data?.list || [];
        const requests: FriendRequest[] = list.map((item: FriendApplyResponse) => {
          const createDate = new Date(
            item.createTime[0],
            item.createTime[1] - 1,
            item.createTime[2],
            item.createTime[3],
            item.createTime[4],
            item.createTime[5]
          );
          return {
            id: item.id.toString(),
            userId: item.applyUserId.toString(),
            nickname: item.applyUserNickname,
            avatar: item.applyUserAvatar || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop',
            message: item.applyRemark,
            timestamp: formatRelativeTime(createDate)
          };
        });
        setFriendRequests(requests);
      }
    } catch (error) {
      console.error('加载好友请求数据失败:', error);
      setRequestCount(0);
      if (shouldLoadList) {
        setFriendRequests([]);
      }
    } finally {
      setIsLoadingRequests(false);
    }
  };

  // 加载好友列表
  const loadFriendsList = async () => {
    try {
      setLoading(true);
      const response = await api.get('/friend/list');
      
      // 后端返回格式: { msg: "操作成功", data: [...] }
      // 需要从 response.data.data 中提取数组
      const data = response.data?.data || [];
      
      console.log('好友列表数据:', data);
      
      // 将后端返回的数据转换为前端Friend格式
      const friendsData: Friend[] = data.map((item: FriendResponse) => ({
        id: item.friendId.toString(),
        name: item.nickname,
        avatar: item.avatar || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop', // 默认头像
        status: 'offline', // 初始化为离线，等待 /friend/status 接口更新
        lastMessage: item.lastMessage || undefined, // null字段不显示
        lastMessageTime: item.lastMessageTime || undefined, // null字段不显示
      }));
      
      setFriends(friendsData);
      
      // 好友列表加载完成后，立即加载在线状态
      if (friendsData.length > 0) {
        await loadFriendStatus();
      }
    } catch (error) {
      console.error('加载好友列表失败:', error);
      // 只有在真正的错误情况下才显示提示，空数组不报错
      setFriends([]);
    } finally {
      setLoading(false);
    }
  };

  // 加载好友数量
  const loadFriendCount = async () => {
    try {
      const response = await api.get('/friend/count');
      // 后端返回格式: { code: 200, msg: "操作成功", data: 1 }
      // data字段直接是数字,不是对象
      if (response.data?.data !== undefined && typeof response.data.data === 'number') {
        setFriendCount(response.data.data);
      } else if (response.data?.data?.count !== undefined) {
        // 兼容后端返回 { data: { count: number } } 的情况
        setFriendCount(response.data.data.count);
      } else if (response.data?.count !== undefined) {
        // 兼容直接返回 { count: number } 的情况
        setFriendCount(response.data.count);
      }
    } catch (error) {
      console.error('加载好友数量失败:', error);
      setFriendCount(0);
    }
  };

  // 加载好友在线状态
  const loadFriendStatus = async () => {
    // 如果已经通过HTTP加载过状态，就不再重复加载
    // 后续状态更新完全依赖 WebSocket
    if (hasLoadedStatusFromHttp.current) {
      console.log('⏭️ 已通过HTTP加载过状态，跳过重复加载，依赖WebSocket实时更新');
      return;
    }
    
    try {
      const response = await api.get('/friend/status');
      // 后端返回格式: { code: 200, msg: "操作成功", data: [StatusVO, ...] }
      // StatusVO: { friendId: Long, status: Boolean }
      const statusList = response.data?.data || [];
      
      console.log('📥 从HTTP接口获取好友在线状态列表:', statusList);
      
      // 更新好友列表中的在线状态
      setFriends(prevFriends => {
        const updatedFriends = prevFriends.map(friend => {
          // 在状态列表中查找对应的好友
          const statusItem = statusList.find(
            (item: any) => item.friendId?.toString() === friend.id
          );
          
          // 如果找到状态信息，更新状态；否则保持离线
          if (statusItem) {
            const newStatus: 'online' | 'offline' = statusItem.status === true ? 'online' : 'offline';
            console.log(`更新好友 ${friend.name} (ID:${friend.id}) 状态: ${newStatus}`);
            return {
              ...friend,
              status: newStatus
            };
          }
          console.log(`好友 ${friend.name} (ID:${friend.id}) 未找到状态信息，保持离线`);
          return friend;
        });
        
        console.log('✅ HTTP状态加载完成后的好友列表:', updatedFriends.map(f => ({ id: f.id, name: f.name, status: f.status })));
        return updatedFriends;
      });
      
      // 标记已完成HTTP状态加载
      hasLoadedStatusFromHttp.current = true;
    } catch (error) {
      console.error('加载好友在线状态失败:', error);
      // 失败不影响好友列表显示，只是状态可能不准确
    }
  };

  // 初始化 WebSocket 连接和加载数据
  useEffect(() => {
    // WebSocket 已在登录时建立连接，这里只确保连接存在
    if (!wsManager.isConnected()) {
      wsManager.connect();
    }

    // 加载好友列表（内部会自动加载在线状态）
    loadFriendsList();
    
    // 加载好友数量
    loadFriendCount();
    
    // 只加载请求数量（不加载列表）
    loadFriendRequests(false);

    // 监听好友申请消息
    const handleFriendRequest = (data: any) => {
      console.log('收到WebSocket消息:', data);
      
      // 只有当 applyType 为 'apply_request' 时才处理好友申请
      if (data.applyType !== 'apply_request') {
        console.log('忽略非好友申请消息, applyType:', data.applyType);
        return;
      }
      
      console.log('收到好友申请通知:', data);
      
      // 清除缓存，强制重新请求最新数据
      requestCache = null;
      lastRequestTime = 0;
      
      // 重新加载数据（会自动更新count和list）
      loadFriendRequests(activeTab === 'requests');
      
      // 弹出通知
      toast.success('收到新的朋友申请');
    };

    // 监听好友在线状态变更消息
    const handleFriendStatusChange = (data: any) => {
      console.log('📡 收到WebSocket原始消息:', JSON.stringify(data, null, 2));
      
      // 后端消息格式可能有两种：
      // 格式1: { type: 'friendStatus', friendUserId: 9, online: true }
      // 格式2: { friendId: 9, status: false }
      // 需要兼容两种字段名
      
      // 提取字段（兼容两种命名）
      const friendId = (data.friendId ?? data.friendUserId)?.toString();
      const statusValue = data.status ?? data.online;
      
      console.log('消息字段:', { friendId, statusValue, status类型: typeof statusValue });
      
      if (friendId !== undefined && statusValue !== undefined) {
        // 兼容 Boolean 和 Integer 类型
        // true 或 1 = 在线，false 或 0 = 离线
        let isOnline = false;
        if (typeof statusValue === 'boolean') {
          isOnline = statusValue;
        } else if (typeof statusValue === 'number') {
          isOnline = statusValue === 1;
        }
        
        const newStatus: 'online' | 'offline' = isOnline ? 'online' : 'offline';
        
        console.log(`🔄 好友 ${friendId} 状态变更为: ${newStatus} (原始值: ${statusValue}, 类型: ${typeof statusValue})`);
        
        // 更新好友列表中的在线状态
        setFriends(prevFriends => {
          // 检查好友是否在列表中
          const friendExists = prevFriends.some(friend => friend.id === friendId);
          
          if (!friendExists) {
            console.warn(`⚠️ 好友 ${friendId} 不在当前好友列表中，可能是列表还未加载完成`);
            return prevFriends;
          }
          
          const updatedFriends = prevFriends.map(friend => 
            friend.id === friendId 
              ? { ...friend, status: newStatus }
              : friend
          );
          console.log('✅ 更新后的好友列表:', updatedFriends.map(f => ({ id: f.id, name: f.name, status: f.status })));
          return updatedFriends;
        });
      } else {
        console.warn('⚠️ 消息格式不匹配，缺少好友ID或状态字段', { 
          friendId, 
          statusValue,
          原始消息: data 
        });
      }
    };

    // 注册消息处理器
    wsManager.on('friend_request', handleFriendRequest);
    wsManager.on('friendStatus', handleFriendStatusChange); // 使用驼峰命名，与后端保持一致

    // 组件卸载时清理
    return () => {
      wsManager.off('friend_request', handleFriendRequest);
      wsManager.off('friendStatus', handleFriendStatusChange); // 使用驼峰命名
    };
  }, []);

  // 监听Tab切换
  useEffect(() => {
    if (activeTab === 'requests') {
      // 切换到好友请求Tab时，加载列表
      loadFriendRequests(true);
    } else if (activeTab === 'friends') {
      // 切换到我的好友Tab时，只加载数量
      loadFriendRequests(false);
    }
  }, [activeTab]);

  const handleAddFriendSuccess = () => {
    // 添加好友成功后刷新好友请求列表
    // 注意：这里不需要刷新好友列表，因为对方还没接受
    toast.success('✅ 好友请求已发送');
  };

  const handleAcceptRequest = async (requestId: string) => {
    const request = friendRequests.find(r => r.id === requestId);
    if (!request) return;

    try {
      // 调用后端API接受好友请求
      // 后端会从token中解析当前登录用户，不需要传targetUserId
      // applyId应该是申请人的用户ID，不是请求记录ID
      await api.post('/friend/accept', {
        applyId: parseInt(request.userId),  // 申请人的用户ID
        applyStatus: 1  // 1=接受
      });

      // 从请求列表中移除
      setFriendRequests(friendRequests.filter(r => r.id !== requestId));
      
      // 更新请求数量
      setRequestCount(prev => Math.max(0, prev - 1));
      
      // 重新加载好友列表和数量
      await loadFriendsList();
      await loadFriendCount();
      
      toast.success(`✅ 已接受 ${request.nickname} 的好友请求`);
    } catch (error) {
      console.error('接受好友请求失败:', error);
      toast.error('接受好友请求失败，请重试');
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    const request = friendRequests.find(r => r.id === requestId);
    
    try {
      // 调用后端API拒绝好友请求
      // 后端会从token中解析当前登录用户，不需要传targetUserId
      // applyId应该是申请人的用户ID，不是请求记录ID
      await api.post('/friend/reject', {
        applyId: request ? parseInt(request.userId) : 0,  // 申请人的用户ID
        applyStatus: 2  // 2=拒绝
      });

      // 从请求列表中移除
      setFriendRequests(friendRequests.filter(r => r.id !== requestId));
      
      // 更新请求数量
      setRequestCount(prev => Math.max(0, prev - 1));
      
      if (request) {
        toast.info(`已拒绝 ${request.nickname} 的好友请求`);
      }
    } catch (error) {
      console.error('拒绝好友请求失败:', error);
      toast.error('拒绝好友请求失败，请重试');
    }
  };

  const handleChatWithFriend = (friend: Friend) => {
    navigate(`/chat/${friend.id}`, { state: { friend } });
  };

  const filteredFriends = friends.filter((friend) =>
    friend.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />

      <div className="pt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">好友管理</h1>
              <p className="text-gray-600 mt-1">
                共 {friendCount} 位好友
              </p>
            </div>
            <button
              onClick={() => setIsAddFriendModalOpen(true)}
              className="flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/30"
            >
              <UserPlus size={20} />
              添加好友
            </button>
          </div>

          {/* Tabs */}
          <div className="border-b border-gray-200 mb-6">
            <div className="flex gap-8">
              <button
                onClick={() => setActiveTab('friends')}
                className={`pb-4 px-2 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'friends'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                我的好友
              </button>
              <button
                onClick={() => setActiveTab('requests')}
                className={`pb-4 px-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
                  activeTab === 'requests'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                好友请求
                {requestCount > 0 && (
                  <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
                    {requestCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Tab Content */}
          {activeTab === 'friends' ? (
            <>
              {/* Loading State */}
              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">加载好友列表中...</p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Search Bar */}
                  <div className="mb-6">
                    <div className="relative max-w-md">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜索好友..."
                        className="w-full pl-12 pr-4 py-3 rounded-lg border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
                      />
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    </div>
                  </div>

                  {/* Friends List */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredFriends.map((friend) => (
                      <div
                        key={friend.id}
                        className="bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-all overflow-hidden"
                      >
                        <div className="p-6">
                          {/* Friend Info */}
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-4">
                              <div className="relative">
                                <img
                                  src={friend.avatar}
                                  alt={friend.name}
                                  className="w-16 h-16 rounded-full object-cover"
                                />
                                <span
                                  className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white ${
                                    friend.status === 'online' ? 'bg-green-500' : 'bg-gray-400'
                                  }`}
                                ></span>
                              </div>
                              <div>
                                <h3 className="text-lg font-semibold text-gray-900">{friend.name}</h3>
                                <span
                                  className={`text-sm ${
                                    friend.status === 'online' ? 'text-green-600' : 'text-gray-500'
                                  }`}
                                >
                                  {friend.status === 'online' ? '在线' : '离线'}
                                </span>
                              </div>
                            </div>
                            <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
                              <MoreVertical size={20} />
                            </button>
                          </div>

                          {/* Last Message */}
                          {friend.lastMessage && (
                            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                              <p className="text-sm text-gray-600 truncate">{friend.lastMessage}</p>
                              <p className="text-xs text-gray-400 mt-1">{friend.lastMessageTime}</p>
                            </div>
                          )}

                          {/* Action Button */}
                          <button
                            onClick={() => handleChatWithFriend(friend)}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors"
                          >
                            <MessageCircle size={18} />
                            发送消息
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Empty State */}
                  {filteredFriends.length === 0 && (
                    <div className="text-center py-16">
                      <div className="w-32 h-32 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                        <UserPlus size={48} className="text-gray-400" />
                      </div>
                      <h3 className="text-xl font-semibold text-gray-900 mb-2">暂无好友</h3>
                      <p className="text-gray-600 mb-6">
                        {searchQuery ? '没有找到匹配的好友' : '开始添加好友，与他们分享精彩内容'}
                      </p>
                      {!searchQuery && (
                        <button
                          onClick={() => setIsAddFriendModalOpen(true)}
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors"
                        >
                          <UserPlus size={20} />
                          添加第一位好友
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            /* Friend Requests Tab */
            <FriendRequestsList
              requests={friendRequests}
              onAccept={handleAcceptRequest}
              onReject={handleRejectRequest}
            />
          )}
        </div>
      </div>

      <AddFriendModal
        open={isAddFriendModalOpen}
        onOpenChange={setIsAddFriendModalOpen}
        onSuccess={handleAddFriendSuccess}
      />
    </div>
  );
}