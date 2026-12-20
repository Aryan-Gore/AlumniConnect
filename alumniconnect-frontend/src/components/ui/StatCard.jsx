import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'
import { formatCount } from '@/utils/formatters'

export function StatCard({ label, value, icon: Icon, trend, className, to }) {
  const Wrapper = to ? Link : 'div'
  return (
    <Wrapper
      {...(to ? { to } : {})}
      className={cn('block rounded-lg border border-border bg-surface px-5 py-4', to && 'transition-all hover:border-accent hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50', className)}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-text-tertiary">{label}</span>
        {Icon && <Icon className="size-4 text-accent" aria-hidden />}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-mono text-2xl font-semibold text-text-primary tabular-nums">
          {typeof value === 'number' ? formatCount(value) : value}
        </span>
        {trend && (
          <span className={cn('text-xs font-medium', trend.direction === 'up' ? 'text-success' : 'text-danger')}>
            {trend.direction === 'up' ? '↑' : '↓'} {trend.label}
          </span>
        )}
      </div>
    </Wrapper>
  )
}
