import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Khalad lama filaan ah ayaa dhacay.' };
  }

  componentDidCatch(error: Error) {
    console.error('Som Anime ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#141B24] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#1F2A38] border border-white/10 rounded-xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#EF4444]/15 text-[#EF4444] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold">Waxaa dhacay khalad lama filaan ah</h2>
            <p className="text-sm text-[#94A3B8] break-words">
              {this.state.message.startsWith('{')
                ? 'Fadlan hubi ogolaanshaha akoonkaaga ama xiriirka kaydka xogta.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Dib u cusboonaysii
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
