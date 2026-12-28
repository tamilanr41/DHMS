import { ArrowUpRight } from 'lucide-react';
import { cn } from '../../utils/formatters';

export function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendPositive = true,
  accent = 'navy',
  onClick,
  className = '',
}) {
  const accentStyles = {
    navy: 'bg-gradient-to-br from-[#0f172a] to-[#1e3a8a] text-white shadow-[0_6px_16px_-4px_rgba(30,58,138,0.45)]',
    sky: 'bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.42)]',
    success: 'bg-gradient-to-br from-[#10b981] to-[#059669] text-white shadow-[0_6px_16px_-4px_rgba(5,150,105,0.4)]',
    warning: 'bg-gradient-to-br from-[#f59e0b] to-[#d97706] text-white shadow-[0_6px_16px_-4px_rgba(217,119,6,0.4)]',
    error: 'bg-gradient-to-br from-[#ef4444] to-[#dc2626] text-white shadow-[0_6px_16px_-4px_rgba(220,38,38,0.4)]',
  };

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
      className={cn(
        'card-surface card-surface-hover group flex flex-col justify-between p-5',
        onClick && 'cursor-pointer',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-[12px]',
            accentStyles[accent] || accentStyles.navy
          )}
        >
          {Icon && <Icon className="h-5 w-5" />}
        </div>
        {onClick && (
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-blue-200 bg-blue-50/70 text-blue-700 transition-colors group-hover:border-blue-500 group-hover:bg-blue-600 group-hover:text-white">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        )}
      </div>

      <div className="mt-4">
        <p className="text-[13px] font-semibold text-slate-700">{title}</p>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
          <h3 className="text-[28px] font-extrabold leading-none tracking-tight text-[#061229]">
            {value}
          </h3>
          {trend && (
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold',
                trendPositive
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              )}
            >
              {trend}
            </span>
          )}
        </div>
        {subtitle && <p className="mt-2 text-xs font-medium text-slate-600">{subtitle}</p>}
      </div>
    </div>
  );
}
