import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

interface ErrorStateProps {
  error: string;
  onRetry: () => void;
}

export const ErrorState = ({ error, onRetry }: ErrorStateProps) => (
  <div className="text-center py-8">
    <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-red-500" />
    <p className="text-lg font-medium text-gray-900 mb-2">Failed to Load Synopsis</p>
    <p className="text-sm text-gray-600 mb-4">{error}</p>
    <Button onClick={onRetry} variant="outline">
      Try Again
    </Button>
  </div>
);