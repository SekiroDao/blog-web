import { useEffect, useState } from 'react';
import api from '../api';

interface Stats {
  articleCount: number;
  activeUserCount: number;
  newUserThisWeek: number;
}

export function IntroSection() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    api
      .get('/stats')
      .then((response: any) => {
        if (response.data?.code === 200 && response.data.data) {
          setStats(response.data.data);
        }
      })
      .catch((error) => {
        console.error('获取平台统计失败:', error);
      });
  }, []);

  const items = [
    { label: '文章总数', value: stats?.articleCount },
    { label: '活跃用户', value: stats?.activeUserCount },
    { label: '本周新增', value: stats?.newUserThisWeek },
  ];

  return (
    <div className="bg-gradient-to-r from-blue-600 to-blue-800 text-white py-16 px-6">
      <div className="max-w-7xl mx-auto">
        <h2 className="text-4xl font-semibold mb-4">欢迎来到同途交友平台</h2>
        <p className="text-xl text-blue-100 max-w-2xl">
          遇见聊得来的人，从一次对话开始。分享你的日常与兴趣，找到真正愿意听你说话的朋友。
        </p>
        <div className="mt-8 flex gap-4">
          {items.map((item) => (
            <div key={item.label} className="bg-white/20 backdrop-blur-sm rounded-lg px-6 py-4">
              <div className="text-3xl font-semibold">
                {item.value === undefined ? '--' : item.value.toLocaleString()}
              </div>
              <div className="text-sm text-blue-100 mt-1">{item.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
