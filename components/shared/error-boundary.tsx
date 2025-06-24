'use client';

import { Component, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: any) => void;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="bg-white rounded-lg p-32 shadow-card border border-red-200 text-center">
          <AlertTriangle className="w-32 h-32 text-red-500 mx-auto mb-16" />
          <h2 className="text-h3 font-semibold text-text-primary mb-8">
            Something went wrong
          </h2>
          <p className="text-body-reg text-text-secondary mb-16">
            {process.env.NODE_ENV === 'development' 
              ? this.state.error?.message 
              : 'An unexpected error occurred. Please try again.'}
          </p>
          <div className="flex gap-12 justify-center">
            <Button
              onClick={() => this.setState({ hasError: false, error: undefined })}
              variant="outline"
              className="flex items-center gap-8"
            >
              <RefreshCw className="w-16 h-16" />
              Try Again
            </Button>
            <Button
              onClick={() => window.location.href = '/upload-schedule'}
              className="bg-primary-blue text-white"
            >
              Start Over
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Specific error boundary for analysis components
export function AnalysisErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary
      fallback={
        <div className="bg-white rounded-lg p-32 shadow-card border border-red-200">
          <div className="flex items-center mb-16 text-red-700">
            <AlertTriangle className="w-24 h-24 mr-12" />
            <h2 className="text-h3 font-semibold">Analysis Error</h2>
          </div>
          <p className="text-body-reg text-text-secondary mb-24">
            Unable to complete the analysis. This could be due to:
          </p>
          <ul className="list-disc list-inside text-body-sm text-text-secondary mb-24 space-y-4">
            <li>Network connectivity issues</li>
            <li>Invalid schedule file format</li>
            <li>Server processing error</li>
          </ul>
          <div className="flex gap-12">
            <Button
              onClick={() => window.location.reload()}
              variant="outline"
            >
              Try Again
            </Button>
            <Button
              onClick={() => window.location.href = '/upload-schedule'}
              className="bg-primary-blue text-white"
            >
              Upload New File
            </Button>
          </div>
        </div>
      }
      onError={(error) => {
        // In production, you would send this to your error tracking service
        console.error('Analysis error:', error);
      }}
    >
      {children}
    </ErrorBoundary>
  );
}