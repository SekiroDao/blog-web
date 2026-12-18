# WebSocket 实时通知系统使用说明

## 📋 功能概述

本项目已集成 WebSocket 长连接,用于实时接收好友申请通知。

## 🔧 技术实现

### 1. **WebSocket 工具类** (`src/utils/websocket.ts`)

核心功能:
- ✅ 从 JWT token 中自动解析用户 ID
- ✅ 自动建立 WebSocket 连接: `ws://localhost:8080/ws/{userId}`
- ✅ 自动重连机制 (最多 5 次,间隔 3 秒)
- ✅ 心跳保活 (每 30 秒发送 ping)
- ✅ 消息分发系统 (支持按类型注册处理器)
- ✅ 单例模式管理 (避免重复连接)

### 2. **消息格式**

#### 接收消息 (后端 → 前端)

后端推送的 `FriendApply` 对象字段:

```json
{
  "type": "friend_request",
  "id": 1001,
  "applyUserId": 1002,
  "targetUserId": 1003,
  "applyRemark": "你好，我想添加你为好友",
  "applyStatus": 0,
  "createTime": "2024-04-06 22:00:00",
  "applyUserNickname": "陈思远",
  "applyUserAvatar": "https://..."
}
```

**字段映射关系**:
| 后端字段 | 前端字段 | 说明 |
|---------|---------|------|
| `id` | `id` | 申请记录ID |
| `applyUserId` | `userId` | 申请人ID |
| `applyUserNickname` | `nickname` | 申请人昵称 |
| `applyUserAvatar` | `avatar` | 申请人头像 (可选) |
| `applyRemark` | `message` | 申请备注/验证消息 |
| `createTime` | `timestamp` | 申请时间 |
| `applyStatus` | - | 申请状态 (0=待处理 1=同意 2=拒绝 3=忽略) |
| `targetUserId` | - | 目标用户ID (当前登录用户) |

#### 发送消息 (前端 → 后端)
```json
{
  "type": "ping"
}
```

### 3. **使用方式**

#### 在组件中使用:
```tsx
import { useEffect } from 'react';
import wsManager from '../utils/websocket';

function MyComponent() {
  useEffect(() => {
    // 连接 WebSocket
    wsManager.connect();

    // 监听好友申请
    const handler = (data) => {
      console.log('收到好友申请:', data);
      
      // 字段映射示例
      const request = {
        id: data.id,
        userId: data.applyUserId,
        nickname: data.applyUserNickname,
        message: data.applyRemark, // 申请备注
        timestamp: new Date(data.createTime),
      };
      
      // 处理逻辑...
    };

    wsManager.on('friend_request', handler);

    // 清理
    return () => {
      wsManager.off('friend_request', handler);
    };
  }, []);

  return <div>...</div>;
}
```

#### 其他可用方法:
```ts
// 断开连接
wsManager.disconnect();

// 发送消息
wsManager.send({ type: 'custom_message', data: '...' });

// 检查连接状态
const connected = wsManager.isConnected();

// 重置状态 (重新登录后调用)
wsManager.reset();

// 监听所有消息
wsManager.on('*', (data) => {
  console.log('收到任意消息:', data);
});
```

## 🔄 工作流程

1. **用户登录** → token 保存到 localStorage
2. **进入好友页面** → 自动调用 `wsManager.connect()`
3. **解析 token** → 提取 userId
4. **建立连接** → `ws://localhost:8080/ws/{userId}`
5. **接收通知** → 后端推送 `FriendApply` 对象 → 前端显示 Toast 通知
6. **断开/重连** → 网络断开自动重连 (最多 5 次)

## 📦 集成示例

### 好友申请通知处理
```tsx
// 在 FriendsPage.tsx 中
useEffect(() => {
  wsManager.connect();

  const handleFriendRequest = (data: any) => {
    // 字段映射: 后端 FriendApply → 前端 FriendRequest
    const newRequest: FriendRequest = {
      id: data.id?.toString(),
      userId: data.applyUserId?.toString(),
      nickname: data.applyUserNickname || '未知用户',
      avatar: data.applyUserAvatar || '默认头像URL',
      message: data.applyRemark, // 关键映射!
      timestamp: new Date(data.createTime || Date.now()),
    };
    
    // 1. 添加到请求列表
    setFriendRequests(prev => [newRequest, ...prev]);
    
    // 2. 弹出 Toast 通知
    toast.info(`📨 ${newRequest.nickname} 发送了好友申请`, {
      description: newRequest.message,
      duration: 5000,
      action: {
        label: '查看',
        onClick: () => setActiveTab('requests'),
      },
    });
  };

  wsManager.on('friend_request', handleFriendRequest);

  return () => {
    wsManager.off('friend_request', handleFriendRequest);
  };
}, []);
```

## 🔐 Token 解析逻辑

JWT 格式: `header.payload.signature`
- 解析 payload 部分 (base64 解码)
- 提取 `userId` 字段 (支持 `userId`/`sub`/`id`)

示例:
```ts
const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjEwMDIsImV4cCI6MTIzNDU2Nzg5MH0...";
// userId = 1002
```

## 🎯 后端 FriendApply 实体类

```java
public class FriendApply {
    private String type;
    private Long id;
    private Long applyUserId;        // 申请人ID
    private Long targetUserId;       // 目标用户ID
    private String applyRemark;      // 申请备注 (验证消息)
    private Short applyStatus;       // 0=待处理 1=同意 2=拒绝 3=忽略
    private LocalDateTime createTime; // 创建时间
    private String applyUserNickname; // 申请人昵称
}
```

## ⚠️ 注意事项

1. **后端要求**: 确保后端 WebSocket 服务运行在 `ws://localhost:8080`
2. **Token 有效性**: 确保登录成功后 token 正确保存到 localStorage
3. **消息类型**: 后端推送的消息必须包含 `type` 字段
4. **字段映射**: 特别注意 `applyRemark` → `message` 的映射关系
5. **自动重连**: 超过 5 次重连失败后停止尝试,需手动调用 `connect()`
6. **页面卸载**: 组件卸载时务必调用 `off()` 清理监听器

##  扩展功能

如需添加其他实时通知 (如聊天消息、点赞通知等),只需:

```ts
// 监听新消息类型
wsManager.on('chat_message', (data) => {
  console.log('收到聊天消息:', data);
});

wsManager.on('like_notification', (data) => {
  console.log('收到点赞通知:', data);
});
```

## 🐛 调试

查看 WebSocket 连接状态:
```ts
console.log('连接状态:', wsManager.isConnected());
```

在浏览器控制台查看日志:
- `WebSocket: 连接成功`
- `WebSocket: 收到消息`
- `WebSocket: 尝试第 X 次重连...`
- `收到好友申请通知: {id, applyUserId, applyRemark, ...}`
