import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-[#142B4A] text-white hover:bg-[#0B1930] active:bg-[#081326] border border-transparent shadow-xs',
  secondary:
    'bg-[#EAF6FC] text-[#142B4A] hover:bg-[#d7edf9] active:bg-[#c6e4f5] border border-transparent',
  outline:
    'bg-white text-[#172B4D] hover:bg-[#F7F9FC] active:bg-[#EAF6FC] border border-[#E7ECF2]',
  danger:
    'bg-[#E56B70] text-white hover:bg-[#d4575c] active:bg-[#c24a4f] border border-transparent',
  dangerOutline:
    'bg-white text-[#E56B70] hover:bg-[#FDF2F2] border border-[#F5C6C8]',
  success:
    'bg-[#24A47F] text-white hover:bg-[#1e8c6c] active:bg-[#19785c] border border-transparent',
  ghost:
    'bg-transparent text-[#172B4D] hover:bg-[#F1F5F9] active:bg-[#E7ECF2] border border-transparent',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs rounded-[10px] gap-1.5',
  md: 'h-10 px-4 text-sm rounded-[10px] gap-2',
  lg: 'h-11 px-5 text-sm rounded-[10px] gap-2',
  icon: 'h-9 w-9 rounded-[10px] p-0 justify-center',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  className = '',
  icon: Icon,
  iconRight: IconRight,
  ...rest
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-medium transition-all duration-200 cursor-pointer select-none whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
      ) : Icon ? (
        <Icon className="h-4 w-4 shrink-0" />
      ) : null}
      {children}
      {IconRight && !loading ? <IconRight className="h-4 w-4 shrink-0" /> : null}
    </button>
  );
}
