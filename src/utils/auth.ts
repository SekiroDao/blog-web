const AUTH_KEYS = ['token', 'isLoggedIn', 'userInfo', 'userId'];

export function clearAuth() {
  AUTH_KEYS.forEach((key) => localStorage.removeItem(key));
}

// 只解 payload 里的 exp，不验签——服务端才是权威，这里只为了不让过期 token 继续显示「已登录」
export function isTokenValid(): boolean {
  const token = localStorage.getItem('token');
  if (!token) return false;
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
    const { exp } = JSON.parse(atob(padded));
    return typeof exp === 'number' && exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

// 启动时用：过期就顺手清掉残留，否则其它直接读 isLoggedIn 的地方仍会误判
export function hasValidSession(): boolean {
  if (localStorage.getItem('isLoggedIn') !== 'true') return false;
  if (!isTokenValid()) {
    clearAuth();
    return false;
  }
  return true;
}
