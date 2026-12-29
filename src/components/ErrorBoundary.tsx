import React from 'react';
import { BrandIcon } from './BrandLogo';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('StudyMate AI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
            <div className="inline-flex rounded-[26%] shadow-[0_6px_18px_rgba(29,78,216,0.24)] mb-4">
              <BrandIcon size={44} />
            </div>
            <h1 className="font-display text-xl font-bold text-slate-900">Something went wrong</h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              StudyMate AI encountered an unexpected issue while loading this view.
            </p>
            <p className="mt-4 text-xs font-mono text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3 break-words text-left">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Reload StudyMate AI
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
