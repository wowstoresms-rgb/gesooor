import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع في التطبيق',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Josour ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#F2F6F1] text-[#11261E] flex items-center justify-center p-6"
        >
          <div className="max-w-lg w-full bg-white border border-[#11261E]/15 rounded-2xl p-8 text-center">
            <h1 className="text-2xl font-extrabold text-[#134435] mb-3">
              تعذر تحميل جزء من الصفحة
            </h1>
            <p className="text-sm text-[#11261E]/75 mb-6 leading-relaxed">
              واجهت منصة جسور خطأً مؤقتاً أثناء قراءة البيانات. يمكنك إعادة تحميل الصفحة للاستمرار بشكل طبيعي.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-xl bg-[#134435] text-[#F2CE74] font-bold text-sm hover:bg-[#0f362a] transition-colors"
            >
              إعادة تحميل المنصة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
