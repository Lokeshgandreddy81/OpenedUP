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

export class ScheduledPageErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ScheduledPage error caught:", error, errorInfo);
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
          className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center"
        >
          <div className="w-12 h-12 rounded-full bg-neutral-100 text-neutral-900 flex items-center justify-center mb-4 border border-neutral-200/60">
            <AlertCircle size={24} />
          </div>
          <h2 className="text-xl sm:text-2xl font-serif font-normal text-neutral-900 tracking-tight mb-2">
            Failed to render Scheduled Tasks
          </h2>
          <p className="text-[13px] text-neutral-500 max-w-md mb-6 leading-relaxed">
            {this.state.error?.message ||
              "An unexpected error occurred while loading scheduled tasks."}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-neutral-900 text-white text-[12px] font-medium hover:bg-neutral-800 transition-all active:scale-[0.98] cursor-pointer border-0 shadow-xs"
          >
            <RotateCcw size={14} />
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ScheduledPageErrorBoundary;
