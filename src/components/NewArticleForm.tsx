import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Upload, Image as ImageIcon, Check } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';

const categories = [
  { value: 'daily', label: '日常' },
  { value: 'entertainment', label: '娱乐' },
  { value: 'life', label: '生活' },
  { value: 'game', label: '游戏' },
  { value: 'technology', label: '科技' },
  { value: 'humanities', label: '人文' },
  { value: 'news', label: '新闻' },
];

export function NewArticleForm() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('daily');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // 显示预览
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      
      // 立即上传图片到服务器
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await api.post('/common/upload', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
        
        // 后端返回的可能是 { code: 200, data: "url" } 或直接是 "url"
        // 需要兼容两种情况
        let imageUrl: string | null = null;
        if (typeof response.data === 'string') {
          // 如果直接返回字符串
          imageUrl = response.data;
        } else if (response.data && typeof response.data === 'object') {
          // 如果返回的是对象，尝试从常见字段中提取
          imageUrl = response.data.url || response.data.data || response.data.path || response.data.filePath;
        }
        
        if (imageUrl) {
          setUploadedImageUrl(imageUrl);
          toast.success('图片上传成功');
        } else {
          console.error('无法解析图片URL，响应数据:', response.data);
          toast.error('图片上传失败，请重试');
        }
      } catch (error: any) {
        console.error('图片上传失败:', error);
        toast.error(error.response?.data?.message || '图片上传失败，请重试');
      } finally {
        setUploading(false);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error('请输入文章标题');
      return;
    }

    if (!content.trim()) {
      toast.error('请输入文章内容');
      return;
    }

    if (!uploadedImageUrl) {
      toast.error('请等待图片上传完成');
      return;
    }

    try {
      await api.post('/article/create', {
        title: title.trim(),
        content: content.trim(),
        type: category,
        image: uploadedImageUrl,
      });
      
      toast.success('文章发布成功！');
      
      // 重置表单
      setTitle('');
      setContent('');
      setCategory('daily');
      setImagePreview(null);
      setUploadedImageUrl(null);
    } catch (error: any) {
      console.error('文章发布失败:', error);
      toast.error(error.response?.data?.message || '文章发布失败，请重试');
    }
  };

  const resetForm = () => {
    setTitle('');
    setContent('');
    setCategory('daily');
    setImagePreview(null);
    setUploadedImageUrl(null);
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg p-8">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="image" className="text-base font-medium text-gray-900 mb-3 block">
            文章封面
          </label>
          <div className="border-2 border-dashed border-gray-300 rounded-xl hover:border-blue-500 transition-colors">
            {imagePreview ? (
              <div className="relative group">
                <img
                  src={imagePreview}
                  alt="预览"
                  className="w-full h-64 object-cover rounded-xl"
                />
                {uploading && (
                  <div className="absolute inset-0 bg-black bg-opacity-50 rounded-xl flex items-center justify-center">
                    <div className="text-white text-center">
                      <div className="animate-spin inline-block w-8 h-8 border-4 border-white border-t-transparent rounded-full mb-2"></div>
                      <p className="text-sm">上传中...</p>
                    </div>
                  </div>
                )}
                <div className="absolute inset-0 bg-black bg-opacity-40 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center">
                  <label htmlFor="image" className="cursor-pointer">
                    <div className="bg-white rounded-lg px-4 py-2 flex items-center gap-2">
                      <Upload className="w-4 h-4" />
                      <span className="text-sm font-medium">更换图片</span>
                    </div>
                  </label>
                </div>
              </div>
            ) : (
              <label
                htmlFor="image"
                className="flex flex-col items-center justify-center h-64 cursor-pointer"
              >
                {uploading ? (
                  <>
                    <div className="animate-spin inline-block w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full mb-3"></div>
                    <span className="text-blue-600 font-medium mb-1">图片上传中...</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="w-12 h-12 text-gray-400 mb-3" />
                    <span className="text-gray-600 font-medium mb-1">点击上传封面图片</span>
                    <span className="text-gray-400 text-sm">支持 JPG、PNG 格式</span>
                  </>
                )}
              </label>
            )}
            <input
              id="image"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />
          </div>
        </div>

        <div>
          <label htmlFor="title" className="text-base font-medium text-gray-900 mb-3 block">
            文章标题
          </label>
          <input
            id="title"
            type="text"
            placeholder="请输入文章标题..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full h-12 px-3 text-base border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div>
          <span className="text-base font-medium text-gray-900 mb-3 block">文章分类</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" role="radiogroup" aria-label="文章分类">
            {categories.map((cat) => (
              <label
                key={cat.value}
                htmlFor={`cat-${cat.value}`}
                className={`relative flex items-center justify-center px-4 py-3 rounded-lg border-2 cursor-pointer transition-all ${
                  category === cat.value
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="category"
                  id={`cat-${cat.value}`}
                  value={cat.value}
                  checked={category === cat.value}
                  onChange={() => setCategory(cat.value)}
                  className="sr-only"
                />
                <span className="font-medium">{cat.label}</span>
                {category === cat.value && (
                  <Check className="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2" />
                )}
              </label>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="content" className="text-base font-medium text-gray-900 mb-3 block">
            文章内容
          </label>
          <textarea
            id="content"
            placeholder="请输入文章内容..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={12}
            className="w-full min-h-[300px] text-base resize-y px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <div className="mt-2 text-sm text-gray-500">{content.length} 字符</div>
        </div>

        <div className="flex gap-4 pt-4">
          <button
            type="submit"
            disabled={uploading}
            className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white h-12 text-base font-medium rounded-md transition-colors"
          >
            {uploading ? '图片上传中...' : '发布文章'}
          </button>
          <button
            type="button"
            disabled={uploading}
            className="px-8 h-12 text-base border border-gray-300 rounded-md hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors"
            onClick={resetForm}
          >
            重置
          </button>
        </div>
      </form>
    </div>
  );
}
