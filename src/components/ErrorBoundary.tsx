import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  inline?: boolean;
  title?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected application error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('MERCHGRID ErrorBoundary caught error:', error, info?.componentStack);
  }

  private handleRecover = () => {
    try {
      this.props.onReset?.();
    } catch {
      // Ignore reset handler errors
    }
    this.setState({ hasError: false, errorMessage: '' });
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let parsedError: Record<string, unknown> | null = null;
    try {
      parsedError = JSON.parse(this.state.errorMessage);
    } catch {
      parsedError = null;
    }

    const heading =
      this.props.title ||
      (parsedError ? 'Firebase Cloud Sync Notice' : 'Workspace View Recovery');

    return (
      <div
        className={
          this.props.inline
            ? 'flex-1 flex items-center justify-center p-6 bg-slate-50/90'
            : 'min-h-screen flex items-center justify-center p-6 bg-slate-100 text-slate-900'
        }
      >
        <div className="bg-white/95 border border-slate-200 shadow-2xl rounded-[24px] p-6 max-w-lg w-full space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900">{heading}</h1>
              <p className="text-xs text-slate-600">
                Your saved workspace data is safe. Recover this view or reload cleanly below.
              </p>
            </div>
          </div>

          <pre className="p-3 rounded-2xl bg-slate-900/5 border border-slate-900/10 text-[11px] font-mono text-slate-800 overflow-x-auto whitespace-pre-wrap max-h-48">
            {parsedError ? JSON.stringify(parsedError, null, 2) : this.state.errorMessage}
          </pre>

          <div className="flex items-center justify-end gap-2">
            {!this.props.inline && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload App</span>
              </button>
            )}
            <button
              type="button"
              onClick={this.handleRecover}
              className="px-4 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{this.props.onReset ? 'Reset & Continue' : 'Dismiss & Continue'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
