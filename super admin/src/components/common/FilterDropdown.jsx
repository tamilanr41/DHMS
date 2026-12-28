import { ChevronDown } from 'lucide-react';

export function FilterDropdown({
  label,
  value,
  onChange,
  options = [],
  allLabel = 'All',
  className = '',
}) {
  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <select
        aria-label={label || allLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 appearance-none bg-white border border-[#E7ECF2] hover:border-[#65B9E8]/60 rounded-[10px] pl-3.5 pr-9 text-sm text-[#172B4D] font-medium cursor-pointer transition-colors duration-200 focus:outline-none focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/20"
      >
        <option value="">{label ? `${label}: ${allLabel}` : allLabel}</option>
        {options.map((opt) => {
          const val = typeof opt === 'string' ? opt : opt.value;
          const lbl = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={val} value={val}>
              {lbl}
            </option>
          );
        })}
      </select>
      <ChevronDown className="h-4 w-4 text-[#8492A6] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  );
}
