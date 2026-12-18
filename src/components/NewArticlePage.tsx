import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { NewArticleForm } from './NewArticleForm';

export function NewArticlePage() {
  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <div className="bg-white border-b">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>返回首页</span>
          </Link>
        </div>
      </div>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">发布新文章</h1>
        <NewArticleForm />
      </div>
    </div>
  );
}
