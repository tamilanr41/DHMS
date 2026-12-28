export function Input({
  label,
  id,
  name,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  helperText,
  required = false,
  disabled = false,
  icon: Icon,
  rightSlot,
  className = '',
  inputClassName = '',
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
        {Icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8492A6] pointer-events-none">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <input
          id={fieldId}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          className={`w-full h-10 bg-white text-sm text-[#172B4D] placeholder:text-[#8492A6] rounded-[10px] border transition-colors duration-200 focus:outline-none disabled:bg-[#F7F9FC] disabled:text-[#8492A6] disabled:cursor-not-allowed ${
            Icon ? 'pl-9' : 'pl-3.5'
          } ${rightSlot ? 'pr-10' : 'pr-3.5'} ${
            error
              ? 'border-[#E56B70] focus:border-[#E56B70] focus:ring-2 focus:ring-[#E56B70]/15'
              : 'border-[#E7ECF2] focus:border-[#65B9E8] focus:ring-2 focus:ring-[#65B9E8]/20'
          } ${inputClassName}`}
          {...rest}
        />
        {rightSlot && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
            {rightSlot}
          </div>
        )}
      </div>
      {error ? (
        <p className="mt-1 text-xs text-[#E56B70]">{error}</p>
      ) : helperText ? (
        <p className="mt-1 text-xs text-[#8492A6]">{helperText}</p>
      ) : null}
    </div>
  );
}
