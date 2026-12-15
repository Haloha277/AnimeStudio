import { Skeleton } from './ui/skeleton';

export function AnimeCardSkeleton() {
  return (
    <div className="flex flex-col gap-2.5">
      <Skeleton className="aspect-[2/3] w-full rounded-[12px]" />
      <Skeleton className="h-4 w-4/5 rounded-[8px]" />
      <Skeleton className="h-3 w-1/2 rounded-[8px]" />
    </div>
  );
}

export function AnimeGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <AnimeCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function HeroBannerSkeleton() {
  return (
    <div className="relative w-full rounded-[20px] overflow-hidden border border-white/[0.06] bg-[#121214] p-6 md:p-10 min-h-[320px] md:min-h-[380px] flex flex-col justify-end gap-4">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-9 w-2/3 max-w-lg" />
      <Skeleton className="h-4 w-full max-w-xl" />
      <Skeleton className="h-4 w-4/5 max-w-md" />
      <div className="flex gap-3 pt-2">
        <Skeleton className="h-11 w-36" />
        <Skeleton className="h-11 w-36" />
      </div>
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="space-y-8">
      <Skeleton className="h-56 md:h-72 w-full rounded-[20px]" />
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 md:gap-8">
        <Skeleton className="aspect-[2/3] w-44 md:w-full rounded-[16px]" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-24 w-full" />
          <div className="flex gap-3">
            <Skeleton className="h-11 w-40" />
            <Skeleton className="h-11 w-40" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2.5">
        {Array.from({ length: 12 }).map((_, i) => (
          <Skeleton key={i} className="h-11 rounded-[10px]" />
        ))}
      </div>
    </div>
  );
}

export function WatchPageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="aspect-video w-full rounded-[16px]" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-7 w-64" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-28" />
          <Skeleton className="h-10 w-28" />
        </div>
      </div>
      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-2">
        {Array.from({ length: 12 }).map((_, i) => (
          <Skeleton key={i} className="h-11 rounded-[10px]" />
        ))}
      </div>
    </div>
  );
}
