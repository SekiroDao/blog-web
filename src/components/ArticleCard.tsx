import { ThumbsUp, MessageCircle, Eye } from 'lucide-react'; 
import { ImageWithFallback } from './figma/ImageWithFallback'; 
import { useState, useEffect } from 'react';
import api from '../api';

interface ArticleCardProps { 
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

export function ArticleCard({ 
  id, 
  title, 
  description, 
  image, 
  author, 
  date, 
  likes, 
  comments, 
  viewCount, 
  isLiked: isLikedProp,
}: ArticleCardProps) { 
  const [likeCount, setLikeCount] = useState(likes);
  const [isLiked, setIsLiked] = useState(isLikedProp);
  const [isLiking, setIsLiking] = useState(false);

  // key 是文章 id，列表重新拉取时卡片不会卸载，props 变了得手动同步
  useEffect(() => { setLikeCount(likes); }, [likes]);
  useEffect(() => { setIsLiked(isLikedProp); }, [isLikedProp]);

  // 处理点赞功能
  const handleLike = async (e: React.MouseEvent) => {
    // 阻止事件冒泡，防止触发 Link 跳转
    e.stopPropagation();
    // 阻止默认行为
    e.preventDefault();
    
    if (isLiking) return;
    
    setIsLiking(true);
    
    try {
      // 获取用户ID
      const userId = localStorage.getItem('userId');
      
      // 调用点赞接口，携带用户ID在请求头中
      const response = await api.post(`/article/like/${id}`, {}, {
        headers: {
          userId: userId
        }
      });
      
      if (response.data && response.data.code === 200) {
        // 获取返回的布尔值
        const liked = response.data.data;
        setIsLiked(liked);
        // 更新点赞数
        if (liked) {
          // 点赞成功，点赞数加1
          setLikeCount(prev => prev + 1);
        } else {
          // 取消点赞，点赞数减1
          setLikeCount(prev => Math.max(0, prev - 1));
        }
      }
    } catch (error) {
      console.error('点赞操作失败:', error);
    } finally {
      setIsLiking(false);
    }
  };

  // 阻止事件冒泡的通用函数
  const handleButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };

  return ( 
    <div className="bg-white rounded-lg shadow-md hover:shadow-xl transition-shadow duration-300 overflow-hidden group"> 
      <div className="relative h-48 overflow-hidden"> 
        <ImageWithFallback 
          src={image} 
          alt={title} 
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
        /> 
      </div>

      <div className="p-6"> 
        <h3 className="text-xl font-semibold text-gray-800 mb-2 line-clamp-2 hover:text-blue-600 cursor-pointer"> 
          {title} 
        </h3> 
        <p className="text-gray-600 mb-4 line-clamp-3">{description}</p>

        <div className="flex items-center justify-between text-sm text-gray-500 mb-4"> 
          <span>{author}</span> 
          <span>{date}</span> 
        </div>

        <div className="flex items-center justify-end gap-4 pt-4 border-t border-gray-100"> 
          <button 
            className={`flex items-center gap-1 transition-colors ${isLiked ? 'text-blue-600' : 'text-gray-600 hover:text-blue-600'}`} 
            onClick={handleLike}
            disabled={isLiking}
            style={{ cursor: isLiking ? 'not-allowed' : 'pointer' }}
          > 
            <ThumbsUp className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} /> 
            <span>{likeCount}</span> 
          </button> 
          <button 
            className="flex items-center gap-1 text-gray-600 hover:text-blue-600 transition-colors" 
            onClick={handleButtonClick}
          > 
            <MessageCircle className="w-5 h-5" /> 
            <span>{comments}</span> 
          </button> 
          <button 
            className="flex items-center gap-1 text-gray-600 hover:text-blue-600 transition-colors" 
            onClick={handleButtonClick}
          > 
            <Eye className="w-5 h-5" /> 
            <span>{viewCount}</span> 
          </button> 
        </div> 
      </div> 
    </div> 
  ); 
 }