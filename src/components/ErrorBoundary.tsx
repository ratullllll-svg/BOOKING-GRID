import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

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

    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="liquid-glass-strong rounded-[26px] p-6 max-w-lg w-full space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900">
                {parsedError ? 'Firebase Cloud Permission / Sync Error' : 'Workspace Error'}
              </h1>
              <p className="text-xs text-slate-500">
                The operation could not be completed. Review the details below.
              </p>
            </div>
          </div>

          <pre className="p-3 rounded-2xl bg-slate-900/5 border border-slate-900/10 text-[11px] font-mono text-slate-800 overflow-x-auto whitespace-pre-wrap">
            {parsedError ? JSON.stringify(parsedError, null, 2) : this.state.errorMessage}
          </pre>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="mac-btn-primary px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Dismiss &amp; Continue</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
