import type { ReactNode } from 'react';
import { Button } from './ui/button';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-[16px] border border-white/[0.06] bg-[#121214]">
      <div className="w-12 h-12 rounded-[12px] bg-[#1A1A1D] border border-white/[0.08] flex items-center justify-center text-[#A1A1A6] mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-[#F5F5F7] mb-1.5">{title}</h3>
      <p className="text-sm text-[#A1A1A6] max-w-md mb-6">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="default">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
