import type { ReactNode } from 'react';
import type { ApiError } from '@/api/client';
import { Card } from '@/components/ui/Card';
import { ChartSkeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { cn } from '@/utils/cn';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  loading?: boolean;
  error?: ApiError | null;
  onRetry?: () => void;
  height?: string;
  children: ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  actions,
  loading,
  error,
  onRetry,
  height = 'h-64',
  children,
  className,
}: ChartCardProps) {
  return (
    <Card title={title} subtitle={subtitle} actions={actions} className={className}>
      {loading ? (
        <ChartSkeleton height={240} />
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} compact />
      ) : (
        <div className={cn('w-full', height)}>{children}</div>
      )}
    </Card>
  );
}
