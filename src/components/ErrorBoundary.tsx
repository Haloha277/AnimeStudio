import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
  routeName?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan saat memuat halaman.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ErrorBoundary${this.props.routeName ? `:${this.props.routeName}` : ''}]`, error, info);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-[16px] border border-[#FF453A]/20 bg-[#121214] my-6">
          <div className="w-12 h-12 rounded-[12px] bg-[#FF453A]/10 flex items-center justify-center text-[#FF453A] mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-[#F5F5F7] mb-1.5">
            Gagal Memuat Tampilan
          </h2>
          <p className="text-sm text-[#A1A1A6] max-w-md mb-6">
            {this.state.message}
          </p>
          <Button onClick={this.handleReset} variant="secondary">
            <RotateCcw className="w-4 h-4" />
            Muat Ulang Bagian Ini
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
