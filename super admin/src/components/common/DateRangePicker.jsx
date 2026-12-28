import { Calendar } from 'lucide-react';

export function DateRangePicker({
  startDate,
  endDate,
  onStartChange,
  onEndChange,
  className = '',
}) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <div className="relative">
        <Calendar className="h-3.5 w-3.5 text-[#8492A6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="date"
          aria-label="Start date"
          value={startDate}
          onChange={(e) => onStartChange(e.target.value)}
          className="h-10 bg-white border border-[#E7ECF2] rounded-[10px] pl-8 pr-2.5 text-xs text-[#172B4D] focus:outline-none focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/20"
        />
      </div>
      <span className="text-xs text-[#8492A6]">to</span>
      <div className="relative">
        <Calendar className="h-3.5 w-3.5 text-[#8492A6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="date"
          aria-label="End date"
          value={endDate}
          onChange={(e) => onEndChange(e.target.value)}
          className="h-10 bg-white border border-[#E7ECF2] rounded-[10px] pl-8 pr-2.5 text-xs text-[#172B4D] focus:outline-none focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/20"
        />
      </div>
    </div>
  );
}
