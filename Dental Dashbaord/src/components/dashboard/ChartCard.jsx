import { ArrowUpRight } from 'lucide-react';
import { cn } from '../../utils/formatters';

export function ChartCard({
  title,
  subtitle,
  icon: Icon,
  headerRight,
  onExpand,
  children,
  className = '',
}) {
  return (
    <div className={cn('card-surface flex flex-col p-5', className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {Icon && (
            <div className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-gradient-to-br from-sky-100 to-blue-100 text-blue-700 border border-blue-200/70">
              <Icon className="h-[18px] w-[18px]" />
            </div>
          )}
          <div>
            <h3 className="text-[16px] font-bold text-[#061229]">{title}</h3>
            {subtitle && <p className="text-xs font-medium text-slate-600">{subtitle}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {headerRight}
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              aria-label={`Open ${title}`}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-blue-200 bg-blue-50/70 text-blue-700 hover:border-blue-500 hover:bg-blue-600 hover:text-white btn-transition"
            >
              <ArrowUpRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}
