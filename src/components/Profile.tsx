import React, { useState, useEffect } from 'react';
import { Camera, Mail, Shield, Bell, Key, Globe, Github, MapPin, Briefcase } from 'lucide-react';
import api from '../api';
import { hasValidSession } from '../utils/auth';
import pca from 'china-division/dist/pca.json';

const PCA = pca as unknown as Record<string, Record<string, string[]>>;

// 直辖市的市级是「市辖区」/「县」这种占位名，拼进地址里很怪，存的时候跳过
const isPlaceholderCity = (city: string) => city === '市辖区' || city === '县';

function composeAddress(province: string, city: string, district: string, detail: string) {
  return `${province}${isPlaceholderCity(city) ? '' : city}${district}${detail.trim()}`;
}

// user_address 只有一列地址，回填表单时按省→市→区的已知名字逐段剥
function parseAddress(full: string) {
  const province = Object.keys(PCA).find((p) => full.startsWith(p)) ?? '';
  if (!province) return { province: '', city: '', district: '', detail: full };
  let rest = full.slice(province.length);

  const cities = Object.keys(PCA[province]);
  // 直辖市存的时候省掉了「市辖区」，只能靠区县名反推它挂在哪个市级下
  const city =
    cities.find((c) => rest.startsWith(c)) ??
    cities.find((c) => PCA[province][c].some((d) => rest.startsWith(d))) ??
    '';
  if (!city) return { province, city: '', district: '', detail: rest };
  if (rest.startsWith(city)) rest = rest.slice(city.length);

  const district = PCA[province][city].find((d) => rest.startsWith(d)) ?? '';
  if (district) rest = rest.slice(district.length);

  return { province, city, district, detail: rest };
}

const Profile = () => {
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(() => hasValidSession());
  const [avatarUrl, setAvatarUrl] = useState('https://images.unsplash.com/photo-1599566150163-29194dcaad36?q=80&w=200&auto=format&fit=crop');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // 联系地址（写进 user_address 表）
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [detail, setDetail] = useState('');
  const [isLoadingAddress, setIsLoadingAddress] = useState(true);
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  const cityOptions = province ? Object.keys(PCA[province] ?? {}) : [];
  const districtOptions = province && city ? (PCA[province]?.[city] ?? []) : [];
  // 表单元素引用
  const formRefs = {
    nickname: React.useRef<HTMLInputElement>(null),
    email: React.useRef<HTMLInputElement>(null),
    profile: React.useRef<HTMLTextAreaElement>(null),
    position: React.useRef<HTMLInputElement>(null),
    location: React.useRef<HTMLInputElement>(null),
    website: React.useRef<HTMLInputElement>(null),
    github: React.useRef<HTMLInputElement>(null)
  };

  // 检查登录状态
  useEffect(() => {
    const checkLoginStatus = () => {
      const status = hasValidSession();
      setIsLoggedIn(status);
      // 如果未登录，重定向到首页
      if (!status) {
        window.location.href = '/';
      }
    };
    
    checkLoginStatus();
    
    // 监听localStorage变化
    const handleStorageChange = () => {
      checkLoginStatus();
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  useEffect(() => {
    api.get('/address')
      .then((response: any) => {
        const saved = response.data?.data;
        if (typeof saved === 'string' && saved) {
          const parsed = parseAddress(saved);
          setProvince(parsed.province);
          setCity(parsed.city);
          setDistrict(parsed.district);
          setDetail(parsed.detail);
        }
      })
      .catch((error) => {
        console.error('获取地址失败:', error);
      })
      .finally(() => setIsLoadingAddress(false));
  }, []);

  // 换省份后下级全部作废，否则会留下不属于该省的市/区
  const handleProvinceChange = (value: string) => {
    setProvince(value);
    setCity('');
    setDistrict('');
  };

  const handleCityChange = (value: string) => {
    setCity(value);
    setDistrict('');
  };

  const handleSaveAddress = async () => {
    if (!province || !city || !district) {
      alert('请先选择省、市、区');
      return;
    }

    const address = composeAddress(province, city, district, detail);
    if (address.length > 255) {
      alert('地址超过 255 个字符，请精简详细地址');
      return;
    }

    setIsSavingAddress(true);
    try {
      await api.put('/address', { address });
      alert('地址保存成功！');
    } catch (error) {
      console.error('保存地址失败:', error);
      alert('地址保存失败，请重试');
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    
    try {
      // 收集表单数据
      const data = {
        nickname: formRefs.nickname.current?.value || '',
        email: formRefs.email.current?.value || '',
        profile: formRefs.profile.current?.value || '',
        position: formRefs.position.current?.value || '',
        location: formRefs.location.current?.value || '',
        website: formRefs.website.current?.value || '',
        github: formRefs.github.current?.value || '',
        avatar: avatarUrl
      };
      
      console.log('发送的个人资料数据:', data);
      
      // 发送 PUT 请求到 /auth/change 接口
      const response = await api.put('/auth/change', data);
      
      console.log('更新个人资料成功:', response);
      alert('个人资料更新成功！');
    } catch (error) {
      console.error('更新个人资料失败:', error);
      alert('更新个人资料失败，请重试');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUploadClick = () => {
    // 触发文件选择
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 检查文件类型和大小
    const allowedTypes = ['image/jpeg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      alert('请选择 JPG 或 PNG 格式的图片');
      return;
    }

    if (file.size > 2 * 1024 * 1024) { // 2MB
      alert('图片大小不能超过 2MB');
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      // 发送上传请求
      const response = await api.post('/common/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      // 接收返回的图片路径
      if (response.data && typeof response.data === 'string') {
        setAvatarUrl(response.data);
      } else if (response.data && response.data.data && typeof response.data.data === 'string') {
        setAvatarUrl(response.data.data);
      }
    } catch (error) {
      console.error('上传头像失败:', error);
      alert('上传头像失败，请重试');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveAvatar = () => {
    // 这里可以实现移除头像的逻辑
    setAvatarUrl('https://images.unsplash.com/photo-1599566150163-29194dcaad36?q=80&w=200&auto=format&fit=crop');
  };

  // 如果未登录，不渲染任何内容（重定向逻辑在useEffect中）
  if (!isLoggedIn) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <main className="flex-1 py-10 px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">账号设置</h1>
          <p className="text-gray-600 mt-2">管理您的个人资料、账号安全和偏好设置。</p>
        </div>

        <div className="flex flex-col md:flex-row gap-8 items-start">
          
          {/* Left Sidebar Navigation */}
          <aside className="w-full md:w-64 flex-shrink-0 flex flex-col gap-1 sticky top-24">
            <button className="justify-start bg-blue-100 text-blue-600 hover:bg-blue-200 w-full font-medium px-4 py-2 rounded-lg flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="mr-3 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg> 个人资料
            </button>
            <button className="justify-start text-gray-600 hover:bg-gray-100 hover:text-gray-900 w-full px-4 py-2 rounded-lg flex items-center">
              <Shield className="mr-3 h-4 w-4" /> 账号与安全
            </button>
            <button className="justify-start text-gray-600 hover:bg-gray-100 hover:text-gray-900 w-full px-4 py-2 rounded-lg flex items-center">
              <Bell className="mr-3 h-4 w-4" /> 消息通知
            </button>
            <button className="justify-start text-gray-600 hover:bg-gray-100 hover:text-gray-900 w-full px-4 py-2 rounded-lg flex items-center">
              <Key className="mr-3 h-4 w-4" /> API 密钥
            </button>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 w-full space-y-6 max-w-4xl">
            
            {/* Avatar Section */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-2">个人头像</h2>
                <p className="text-gray-600 mb-4">更新您的头像以便其他用户更好地认识您</p>
                <div className="flex items-center gap-8">
                  <div className="relative group cursor-pointer">
                    <div className="h-28 w-28 rounded-full border-4 border-white shadow-sm overflow-hidden transition-all group-hover:opacity-80">
                      <img 
                        src={avatarUrl} 
                        alt="Current avatar" 
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                      <Camera className="text-white h-8 w-8" />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="flex gap-3">
                      <button 
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-sm" 
                        onClick={handleUploadClick}
                        disabled={isUploading}
                      >
                        {isUploading ? "上传中..." : "上传新头像"}
                      </button>
                      <button 
                        className="px-4 py-2 border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-50 hover:text-red-600 hover:bg-red-50"
                        onClick={handleRemoveAvatar}
                      >
                        移除头像
                      </button>
                      {/* 隐藏的文件输入 */}
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/jpeg,image/png"
                        className="hidden"
                      />
                    </div>
                    <p className="text-xs text-gray-500">
                      推荐使用 256x256 像素的正方形图片。支持 JPG、PNG 格式，最大不超过 2MB。
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Basic Info Section */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-2">基础资料</h2>
                <p className="text-gray-600 mb-6">这些信息将公开显示在您的个人主页上</p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label htmlFor="nickname" className="text-sm font-medium text-gray-700">昵称 / 显示名称 <span className="text-red-500">*</span></label>
                    <input 
                      id="nickname" 
                      ref={formRefs.nickname}
                      defaultValue="李用户" 
                      placeholder="输入您的昵称" 
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="email" className="text-sm font-medium text-gray-700">联系邮箱</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input 
                        id="email" 
                        ref={formRefs.email}
                        type="email" 
                        defaultValue="developer.li@example.com" 
                        className="w-full px-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                        disabled 
                      />
                    </div>
                    <p className="text-[11px] text-gray-500">邮箱用于账号安全，不会公开显示在主页。</p>
                  </div>
                </div>

                <div className="space-y-2 mt-6">
                  <label htmlFor="profile" className="text-sm font-medium text-gray-700">个人简介</label>
                  <textarea 
                    id="profile" 
                    ref={formRefs.profile}
                    placeholder="简短地介绍一下你自己、你的技术栈或你正在做的事情..." 
                    className="w-full h-24 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    defaultValue="热爱开源，专注于 Java 后端开发及微服务架构。目前正在学习前沿的云原生技术。"
                  />
                  <div className="flex justify-end">
                    <span className="text-[11px] text-gray-500">0 / 200 字</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6">
                  <div className="space-y-2">
                    <label htmlFor="position" className="text-sm font-medium text-gray-700">职位 / 头衔</label>
                    <div className="relative">
                      <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input 
                        id="position" 
                        ref={formRefs.position}
                        placeholder="例如：高级后端工程师" 
                        className="w-full px-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                        defaultValue="Java Engineer" 
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="location" className="text-sm font-medium text-gray-700">所在地</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input 
                        id="location" 
                        ref={formRefs.location}
                        placeholder="例如：中国，北京" 
                        className="w-full px-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                        defaultValue="中国，北京" 
                      />
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* 联系地址 Section */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-2">联系地址</h2>
                <p className="text-gray-600 mb-6">AI 助手会按这个地址为你推荐附近的景点</p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="province" className="text-sm font-medium text-gray-700">省份</label>
                    <select
                      id="province"
                      value={province}
                      onChange={(e) => handleProvinceChange(e.target.value)}
                      disabled={isLoadingAddress}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-gray-100"
                    >
                      <option value="">请选择省份</option>
                      {Object.keys(PCA).map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="city" className="text-sm font-medium text-gray-700">城市</label>
                    <select
                      id="city"
                      value={city}
                      onChange={(e) => handleCityChange(e.target.value)}
                      disabled={!province || isLoadingAddress}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-gray-100"
                    >
                      <option value="">请选择城市</option>
                      {cityOptions.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="district" className="text-sm font-medium text-gray-700">区 / 县</label>
                    <select
                      id="district"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      disabled={!city || isLoadingAddress}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-gray-100"
                    >
                      <option value="">请选择区 / 县</option>
                      {districtOptions.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 mt-6">
                  <label htmlFor="addressDetail" className="text-sm font-medium text-gray-700">详细地址</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      id="addressDetail"
                      value={detail}
                      onChange={(e) => setDetail(e.target.value)}
                      placeholder="街道、门牌号，例如：小寨东路 1 号"
                      className="w-full px-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <p className="text-[11px] text-gray-500">
                    保存后会写入 user_address 表，AI 助手规划旅行时用它做地理编码。
                  </p>
                </div>

                <div className="flex justify-end mt-6">
                  <button
                    className="px-8 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-sm disabled:bg-gray-300"
                    onClick={handleSaveAddress}
                    disabled={isSavingAddress || isLoadingAddress}
                  >
                    {isSavingAddress ? "保存中..." : "保存地址"}
                  </button>
                </div>
              </div>
            </div>

            {/* Social Links Section */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-2">社交链接</h2>
                <p className="text-gray-600 mb-6">添加您的其他平台链接，让大家更好地找到您</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label htmlFor="website" className="text-sm font-medium text-gray-700">个人网站</label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input 
                        id="website" 
                        ref={formRefs.website}
                        placeholder="https://yourwebsite.com" 
                        className="w-full px-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="github" className="text-sm font-medium text-gray-700">GitHub 主页</label>
                    <div className="relative">
                      <Github className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input 
                        id="github" 
                        ref={formRefs.github}
                        placeholder="https://github.com/yourname" 
                        className="w-full px-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
                        defaultValue="https://github.com/developer-li" 
                      />
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end p-6 border-t border-gray-200">
                <div className="flex gap-4">
                  <button className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">取消</button>
                  <button 
                    className="px-8 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-sm" 
                    onClick={handleSave} 
                    disabled={isSaving}
                  >
                    {isSaving ? "保存中..." : "保存更改"}
                  </button>
                </div>
              </div>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
};

export default Profile;