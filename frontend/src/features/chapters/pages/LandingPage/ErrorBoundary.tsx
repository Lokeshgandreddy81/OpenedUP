import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertCircle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class LandingPageErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("LandingPage error caught:", error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public override render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-black flex flex-col items-center justify-center p-6 text-center text-white select-none"
        >
          <div className="w-12 h-12 rounded-2xl bg-neutral-900 text-neutral-300 border-0 flex items-center justify-center mb-4 shadow-sm">
            <AlertCircle size={24} />
          </div>
          <h2 className="text-lg font-semibold text-white mb-2">Failed to load Landing view</h2>
          <p className="text-xs text-neutral-400 max-w-md mb-6 leading-relaxed">
            {this.state.error?.message || "An unexpected error occurred while loading this screen."}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-neutral-950 text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer border-0 shadow-sm"
          >
            <RotateCcw size={15} />
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default LandingPageErrorBoundary;
