import { ChevronRight, TrendingUp, TrendingDown } from 'lucide-react';

const TONE_MAP = {
  navy: {
    iconBg: 'bg-[#EAF6FC]',
    iconText: 'text-[#142B4A]',
  },
  sky: {
    iconBg: 'bg-[#EAF6FC]',
    iconText: 'text-[#65B9E8]',
  },
  success: {
    iconBg: 'bg-[#E9F7F2]',
    iconText: 'text-[#24A47F]',
  },
  warning: {
    iconBg: 'bg-[#FEF7E6]',
    iconText: 'text-[#B47E14]',
  },
  error: {
    iconBg: 'bg-[#FDEEEF]',
    iconText: 'text-[#E56B70]',
  },
};

export function KPICard({
  title,
  value,
  subtitle,
  trend,
  trendDirection = 'up',
  icon: Icon,
  tone = 'navy',
  onClick,
  actionLabel,
  className = '',
}) {
  const styles = TONE_MAP[tone] || TONE_MAP.navy;
  const clickable = typeof onClick === 'function';

  return (
    <div
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (clickable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`group flex flex-col justify-between rounded-[14px] border border-[#E7ECF2] bg-white p-3.5 transition-all duration-200 ${
        clickable
          ? 'cursor-pointer hover:border-[#65B9E8] hover:shadow-[0_4px_14px_rgba(20,43,74,0.06)] hover:-translate-y-0.5'
          : 'shadow-[0_1px_6px_rgba(11,25,48,0.025)]'
      } ${className}`}
    >
      {/* Top Row: Icon + Title + Chevron */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] ${styles.iconBg} ${styles.iconText}`}
          >
            {Icon && <Icon className="h-4 w-4" />}
          </div>
          <p className="truncate text-[12px] font-medium text-[#64748B]">{title}</p>
        </div>

        {clickable && (
          <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8] transition-colors group-hover:text-[#142B4A]" />
        )}
      </div>

      {/* Value */}
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="truncate text-[20px] font-bold tracking-tight text-[#0B1930] leading-none">
          {value}
        </p>
        {actionLabel && (
          <span className="shrink-0 text-[11px] font-medium text-[#142B4A] transition-colors group-hover:text-[#65B9E8]">
            {actionLabel}
          </span>
        )}
      </div>

      {/* Footer */}
      {(trend || subtitle) && (
        <div className="mt-2.5 flex items-center gap-1.5 border-t border-[#F1F5F9] pt-2 text-[11px] min-w-0">
          {trend && (
            <span
              className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold ${
                trendDirection === 'down'
                  ? 'bg-[#FDEEEF] text-[#C64B50]'
                  : 'bg-[#E9F7F2] text-[#1E8768]'
              }`}
            >
              {trendDirection === 'down' ? (
                <TrendingDown className="h-2.5 w-2.5" />
              ) : (
                <TrendingUp className="h-2.5 w-2.5" />
              )}
              {trend}
            </span>
          )}
          {subtitle && (
            <span className="truncate text-[#8492A6]">{subtitle}</span>
          )}
        </div>
      )}
    </div>
  );
}
