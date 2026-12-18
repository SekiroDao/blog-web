/**
 * WebSocket 工具类 - 管理实时通知长连接
 * 功能:
 * 1. 从 token 中解析用户 ID
 * 2. 建立 WebSocket 连接
 * 3. 自动重连机制
 * 4. 心跳保活
 * 5. 消息分发
 */

type MessageHandler = (data: any) => void;

class WebSocketManager {
  private static instance: WebSocketManager;
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 3000; // 3秒后重连
  private heartbeatInterval = 10000; // 10秒心跳，与后端保持一致
  private handlers: Map<string, MessageHandler[]> = new Map();
  private isManuallyClosed = false;

  private constructor() {}

  public static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  /**
   * 建立 WebSocket 连接
   * 连接时将token作为路径参数传递，由后端解析userId
   * 后端路径是 /ws/{token}，端口是 8092
   */
  public connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      console.log('WebSocket: 连接已存在');
      return;
    }

    if (this.isManuallyClosed) {
      console.log('WebSocket: 已手动关闭,不再自动连接');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      console.warn('WebSocket: 未找到 token');
      return;
    }

    // 走同源，由 nginx 把 /ws 反代到后端；写死 localhost:8092 的话线上会去连访客自己的机器
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/${token}`;
    console.log('WebSocket: 正在连接（token作为路径参数）');

    try {
      this.ws = new WebSocket(wsUrl);

      // 连接成功
      this.ws.onopen = () => {
        console.log('WebSocket: 连接成功');
        this.reconnectAttempts = 0;
        this.startHeartbeat();
      };

      // 接收消息
      this.ws.onmessage = (event) => {
        // 后端心跳回复 pong，直接返回不处理
        if (event.data === 'pong') {
          return;
        }
        
        try {
          const data = JSON.parse(event.data);
          console.log('WebSocket: 收到消息', data);
          this.dispatchMessage(data);
        } catch (error) {
          console.error('WebSocket: 消息解析失败', error);
        }
      };

      // 连接关闭
      this.ws.onclose = (event) => {
        console.log(`WebSocket: 连接关闭 (code: ${event.code}, reason: ${event.reason})`);
        this.stopHeartbeat();

        // 如果不是手动关闭,尝试重连
        if (!this.isManuallyClosed) {
          this.reconnect();
        }
      };

      // 连接错误
      this.ws.onerror = (error) => {
        console.error('WebSocket: 连接错误', error);
      };
    } catch (error) {
      console.error('WebSocket: 创建连接失败', error);
      this.reconnect();
    }
  }

  /**
   * 断开连接
   */
  public disconnect(): void {
    this.isManuallyClosed = true;
    this.stopHeartbeat();
    this.clearReconnectTimer();

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    console.log('WebSocket: 已断开连接');
  }

  /**
   * 重新连接
   */
  private reconnect(): void {
    if (this.isManuallyClosed) return;

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn(`WebSocket: 达到最大重连次数 (${this.maxReconnectAttempts}),停止重连`);
      return;
    }

    this.reconnectAttempts++;
    console.log(
      `WebSocket: ${this.reconnectInterval / 1000}秒后尝试第 ${this.reconnectAttempts} 次重连...`
    );

    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, this.reconnectInterval);
  }

  /**
   * 启动心跳保活
   */
  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        // 后端期望字符串 "ping"，而不是 JSON 对象
        this.ws.send('ping');
      }
    }, this.heartbeatInterval);
  }

  /**
   * 停止心跳
   */
  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  /**
   * 清除重连定时器
   */
  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * 注册消息处理器
   * @param messageType 消息类型(如 'friend_request')
   * @param handler 处理函数
   */
  public on(messageType: string, handler: MessageHandler): void {
    if (!this.handlers.has(messageType)) {
      this.handlers.set(messageType, []);
    }
    this.handlers.get(messageType)!.push(handler);
  }

  /**
   * 移除消息处理器
   */
  public off(messageType: string, handler?: MessageHandler): void {
    if (!handler) {
      this.handlers.delete(messageType);
    } else {
      const handlers = this.handlers.get(messageType);
      if (handlers) {
        this.handlers.set(
          messageType,
          handlers.filter((h) => h !== handler)
        );
      }
    }
  }

  /**
   * 分发消息到对应的处理器
   */
  private dispatchMessage(data: any): void {
    let { type } = data;
    
    // 如果消息没有 type 字段，尝试自动识别消息类型
    if (!type) {
      // 识别好友状态消息
      const hasStatusFields = (data.friendId !== undefined && data.status !== undefined) ||
                              (data.friendUserId !== undefined && data.online !== undefined);
      if (hasStatusFields) {
        type = 'friendStatus';
        console.log('🔍 自动识别消息类型为: friendStatus');
      }
      // 识别聊天消息（包含 userId, targetUserId, content 字段）
      else if (data.userId !== undefined && data.targetUserId !== undefined && data.content !== undefined) {
        type = 'chatMessage';
        console.log('🔍 自动识别消息类型为: chatMessage');
      }
    }
    
    console.log('📨 WebSocket消息分发 - type:', type, 'data:', data);
    
    const handlers = this.handlers.get(type) || [];
    handlers.forEach((handler) => {
      try {
        handler(data);
      } catch (error) {
        console.error(`WebSocket: 消息处理器执行失败 (${type})`, error);
      }
    });

    // 同时触发通用处理器
    const allHandlers = this.handlers.get('*') || [];
    allHandlers.forEach((handler) => {
      try {
        handler(data);
      } catch (error) {
        console.error('WebSocket: 通用消息处理器执行失败', error);
      }
    });
  }

  /**
   * 发送消息
   */
  public send(data: any): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    } else {
      console.warn('WebSocket: 连接未打开,无法发送消息');
    }
  }

  /**
   * 获取连接状态
   */
  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * 重置手动关闭标记(用于重新登录)
   */
  public reset(): void {
    this.isManuallyClosed = false;
    this.reconnectAttempts = 0;
  }
}

// 导出单例
export const wsManager = WebSocketManager.getInstance();
export default wsManager;