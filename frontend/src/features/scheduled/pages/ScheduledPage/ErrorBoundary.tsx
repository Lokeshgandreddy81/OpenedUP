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
          <div className="w-12 h-12 rounded-full bg-neutral-100 text-neutral-900 flex items-center justify-center mb-4 border-0">
            <AlertCircle size={24} />
          </div>
          <h2 className="text-lg font-medium text-neutral-900 mb-2">
            Failed to render Scheduled Tasks
          </h2>
          <p className="text-[12px] text-neutral-500 max-w-md mb-6">
            {this.state.error?.message ||
              "An unexpected error occurred while loading scheduled tasks."}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-neutral-900 text-white text-[11px] font-medium hover:bg-neutral-800 transition-colors cursor-pointer border-0"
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
