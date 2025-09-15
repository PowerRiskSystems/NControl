import { Skeleton } from '@/components/ui/skeleton';

export const LoadingState = () => (
  <div className="space-y-4">
    <div className="flex items-center gap-3 mb-4">
      <Skeleton className="h-5 w-5" />
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-5 w-16" />
    </div>
    
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-20 w-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
    
    <Skeleton className="h-32 w-full" />
    
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  </div>
);