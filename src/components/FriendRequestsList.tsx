import { Check, X } from 'lucide-react';

export interface FriendRequest {
  id: string;
  userId: string;
  nickname: string;
  avatar: string;
  message?: string;
  timestamp: string; // 相对时间字符串（如"刚刚"、"5分钟前"）
}

interface FriendRequestsListProps {
  requests: FriendRequest[];
  onAccept: (requestId: string) => void;
  onReject: (requestId: string) => void;
}

export function FriendRequestsList({ requests, onAccept, onReject }: FriendRequestsListProps) {
  if (requests.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-24 h-24 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
          <span className="text-4xl">📭</span>
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">暂无好友请求</h3>
        <p className="text-gray-600">当有人发送好友请求时，会显示在这里</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {requests.map((request) => (
        <div
          key={request.id}
          className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-all"
        >
          <div className="flex items-start gap-4">
            {/* Avatar */}
            <img
              src={request.avatar}
              alt={request.nickname}
              className="w-14 h-14 rounded-full object-cover flex-shrink-0"
            />

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h4 className="font-semibold text-gray-900">{request.nickname}</h4>
                  <p className="text-sm text-gray-500">ID: {request.userId}</p>
                </div>
                <span className="text-xs text-gray-400">{request.timestamp}</span>
              </div>

              {request.message && (
                <p className="text-sm text-gray-600 mb-3 line-clamp-2">{request.message}</p>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => onAccept(request.id)}
                  className="flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
                >
                  <Check size={16} />
                  接受
                </button>
                <button
                  onClick={() => onReject(request.id)}
                  className="flex items-center justify-center gap-2 px-5 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
                >
                  <X size={16} />
                  拒绝
                </button>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
