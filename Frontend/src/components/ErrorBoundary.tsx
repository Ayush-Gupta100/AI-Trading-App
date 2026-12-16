import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-terminal-950 p-6">
          <div className="panel max-w-md p-6 text-center">
            <h1 className="text-base font-semibold text-white">Something went wrong</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              The terminal hit an unexpected rendering error. Reload the page to reconnect to the trading backend.
            </p>
            {this.state.message && (
              <p className="mono mt-3 break-words rounded-lg border border-terminal-700 bg-terminal-900 px-3 py-2 text-[11px] text-slate-500">
                {this.state.message}
              </p>
            )}
            <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-4">
              Reload terminal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
