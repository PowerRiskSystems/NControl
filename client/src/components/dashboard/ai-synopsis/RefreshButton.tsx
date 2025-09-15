import { Button } from '@/components/ui/button';
import { RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RefreshButtonProps {
  onClick: () => void;
  loading: boolean;
}

export const RefreshButton = ({ onClick, loading }: RefreshButtonProps) => (
  <Button
    variant="outline"
    size="sm"
    onClick={onClick}
    disabled={loading}
    className="gap-2"
  >
    <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
    {loading ? 'Refreshing...' : 'Refresh'}
  </Button>
);