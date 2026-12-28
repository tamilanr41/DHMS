import { Search, X } from 'lucide-react';

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search...',
  className = '',
  inputClassName = '',
  ariaLabel = 'Search',
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className="h-4 w-4 text-[#8492A6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full h-10 bg-white border border-[#E7ECF2] rounded-[12px] pl-10 pr-8 text-sm text-[#172B4D] placeholder:text-[#8492A6] transition-colors duration-200 focus:outline-none focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/20 ${inputClassName}`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8492A6] hover:text-[#172B4D] p-0.5 rounded-full hover:bg-[#F7F9FC] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
