import { ChevronDown } from 'lucide-react';

export function Select({
  label,
  id,
  name,
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  error,
  helperText,
  required = false,
  disabled = false,
  className = '',
  ...rest
}) {
  const fieldId = id || name;

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label
          htmlFor={fieldId}
          className="block text-[13px] font-medium text-[#172B4D] mb-1.5"
        >
          {label}
          {required && <span className="text-[#E56B70] ml-0.5">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          id={fieldId}
          name={name}
          value={value}
          onChange={onChange}
          disabled={disabled}
          className={`w-full h-10 appearance-none bg-white text-sm text-[#172B4D] rounded-[10px] border pl-3.5 pr-9 transition-colors duration-200 focus:outline-none disabled:bg-[#F7F9FC] disabled:text-[#8492A6] disabled:cursor-not-allowed cursor-pointer ${
            error
              ? 'border-[#E56B70] focus:border-[#E56B70] focus:ring-2 focus:ring-[#E56B70]/15'
              : 'border-[#E7ECF2] focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/20'
          }`}
          {...rest}
        >
          {placeholder && <option value="">{placeholder}</option>}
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
        <ChevronDown className="h-4 w-4 text-[#8492A6] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
      </div>
      {error ? (
        <p className="mt-1 text-xs text-[#E56B70]">{error}</p>
      ) : helperText ? (
        <p className="mt-1 text-xs text-[#8492A6]">{helperText}</p>
      ) : null}
    </div>
  );
}
