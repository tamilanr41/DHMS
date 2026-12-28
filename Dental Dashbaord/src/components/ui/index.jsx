import { useEffect, useState, useRef } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import { cn, getStatusVariant, getInitials } from '../../utils/formatters';

/* ---------------- BUTTON ---------------- */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-gradient-to-r from-[#0ea5e9] to-[#2563eb] text-white hover:from-[#0284c7] hover:to-[#1d4ed8] shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)] disabled:opacity-50',
    sky: 'bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white hover:from-[#0369a1] hover:to-[#1d4ed8] shadow-xs',
    secondary:
      'bg-white text-[#0f172a] border border-blue-200/80 hover:bg-blue-50/60 hover:border-blue-300',
    soft: 'bg-blue-50 text-blue-800 border border-blue-200/60 hover:bg-blue-100',
    ghost: 'bg-transparent text-slate-800 hover:bg-blue-50/70',
    danger: 'bg-gradient-to-r from-[#ef4444] to-[#dc2626] text-white hover:from-[#dc2626] hover:to-[#b91c1c] shadow-xs',
    dangerSoft: 'bg-rose-50 text-rose-700 border border-rose-200/60 hover:bg-rose-100',
    success: 'bg-gradient-to-r from-[#10b981] to-[#059669] text-white hover:from-[#059669] hover:to-[#047857] shadow-xs',
  };
  const sizes = {
    xs: 'px-2.5 py-1.5 text-xs rounded-[8px] gap-1.5',
    sm: 'px-3 py-1.5 text-[13px] rounded-[9px] gap-1.5',
    md: 'px-4 py-2 text-sm rounded-[10px] gap-2',
    lg: 'px-5 py-2.5 text-sm rounded-[11px] gap-2',
  };
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-medium btn-transition focus:outline-none focus:ring-2 focus:ring-[#65B9E8]/40 disabled:opacity-60',
        variants[variant] || variants.primary,
        sizes[size] || sizes.md,
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

/* ---------------- INPUT / SELECT / TEXTAREA ---------------- */
export function FieldWrapper({ label, error, helper, required, children, className = '' }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label className="block text-[13px] font-semibold text-slate-800">
          {label} {required && <span className="text-rose-600">*</span>}
        </label>
      )}
      {children}
      {error && (
        <p className="flex items-center gap-1 text-xs font-medium text-rose-600">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
      {!error && helper && <p className="text-xs font-medium text-slate-600">{helper}</p>}
    </div>
  );
}

export function Input({ label, error, helper, required, className = '', containerClassName = '', ...props }) {
  return (
    <FieldWrapper label={label} error={error} helper={helper} required={required} className={containerClassName}>
      <input className={cn('input-base', error && 'input-error', className)} {...props} />
    </FieldWrapper>
  );
}

export function Select({ label, error, helper, required, options = [], children, className = '', containerClassName = '', ...props }) {
  return (
    <FieldWrapper label={label} error={error} helper={helper} required={required} className={containerClassName}>
      <select className={cn('input-base bg-white', error && 'input-error', className)} {...props}>
        {children
          ? children
          : options.map((opt) => {
              const val = typeof opt === 'object' ? opt.value : opt;
              const lbl = typeof opt === 'object' ? opt.label : opt;
              return (
                <option key={val} value={val}>
                  {lbl}
                </option>
              );
            })}
      </select>
    </FieldWrapper>
  );
}

export function Textarea({ label, error, helper, required, rows = 3, className = '', containerClassName = '', ...props }) {
  return (
    <FieldWrapper label={label} error={error} helper={helper} required={required} className={containerClassName}>
      <textarea
        rows={rows}
        className={cn('input-base resize-none', error && 'input-error', className)}
        {...props}
      />
    </FieldWrapper>
  );
}

export function Checkbox({ label, checked, onChange, disabled, description, className = '' }) {
  return (
    <label
      className={cn(
        'inline-flex items-start gap-2.5 select-none',
        disabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer',
        className
      )}
    >
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={onChange}
        disabled={disabled}
        className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#142B4A] accent-[#142B4A] focus:ring-[#65B9E8]"
      />
      {(label || description) && (
        <span>
          {label && <span className="block text-sm font-medium text-[#172B4D]">{label}</span>}
          {description && <span className="block text-xs text-[#8492A6]">{description}</span>}
        </span>
      )}
    </label>
  );
}

/* ---------------- SEARCH BAR ---------------- */
export function SearchBar({ value, onChange, placeholder = 'Search...', className = '' }) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8492A6]" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input-base pl-9 pr-8"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#8492A6] hover:bg-[#F1F5F9] hover:text-[#172B4D]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/* ---------------- BADGE ---------------- */
export function Badge({ children, variant, dot = false, className = '' }) {
  const resolved = variant || getStatusVariant(children);
  const styles = {
    success: 'bg-[#E9F8F3] text-[#177E5F] border-[#C9EFE2]',
    warning: 'bg-[#FEF6E6] text-[#9E6B0C] border-[#F8E2B3]',
    error: 'bg-[#FDEEEF] text-[#C84349] border-[#F7CFD2]',
    info: 'bg-[#EAF6FC] text-[#145880] border-[#CAE6F6]',
    navy: 'bg-[#142B4A] text-white border-[#142B4A]',
    neutral: 'bg-[#F2F5F9] text-[#5B6B82] border-[#E2E8F0]',
  };
  const dotColors = {
    success: 'bg-[#24A47F]',
    warning: 'bg-[#F2B84B]',
    error: 'bg-[#E56B70]',
    info: 'bg-[#65B9E8]',
    navy: 'bg-[#65B9E8]',
    neutral: 'bg-[#8492A6]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        styles[resolved] || styles.neutral,
        className
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dotColors[resolved] || dotColors.neutral)} />}
      {children}
    </span>
  );
}

/* ---------------- AVATAR ---------------- */
export function Avatar({ name, color = '#142B4A', size = 'md', className = '' }) {
  const sizes = {
    sm: 'h-7 w-7 text-[11px]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-11 w-11 text-sm',
    xl: 'h-16 w-16 text-lg',
  };
  return (
    <div
      style={{ backgroundColor: color }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white',
        sizes[size] || sizes.md,
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
}

/* ---------------- TABS ---------------- */
export function Tabs({ tabs, active, onChange, className = '' }) {
  return (
    <div className={cn('inline-flex flex-wrap items-center gap-1 rounded-full bg-[#EEF2F7] p-1', className)}>
      {tabs.map((tab) => {
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChange(tab.key)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium btn-transition',
              isActive
                ? 'bg-[#142B4A] text-white shadow-xs'
                : 'text-[#5B6B82] hover:text-[#172B4D]'
            )}
          >
            {tab.icon && <tab.icon className="h-3.5 w-3.5" />}
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 text-[11px]',
                  isActive ? 'bg-white/20 text-white' : 'bg-white text-[#5B6B82]'
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- MODAL ---------------- */
export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', className = '' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1930]/45 p-4 backdrop-blur-[2px] no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'animate-fade-slide flex max-h-[92vh] w-full flex-col rounded-[18px] border border-[#E7ECF2] bg-white shadow-2xl',
          sizes[size] || sizes.md,
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E7ECF2] px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-[#0B1930]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[#8492A6]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full p-1.5 text-[#8492A6] hover:bg-[#F1F5F9] hover:text-[#172B4D] btn-transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E7ECF2] bg-[#F7F9FC]/60 px-6 py-3.5 rounded-b-[18px]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- CONFIRM DIALOG ---------------- */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  description = 'This action cannot be undone.',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant}
            onClick={() => {
              onConfirm?.();
              onClose?.();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
            variant === 'danger' ? 'bg-[#FDEEEF] text-[#E56B70]' : 'bg-[#EAF6FC] text-[#142B4A]'
          )}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="pt-1 text-sm leading-relaxed text-[#5B6B82]">{description}</p>
      </div>
    </Modal>
  );
}

/* ---------------- EMPTY STATE ---------------- */
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[#D5DFE9] bg-white/60 px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF6FC] text-[#142B4A]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h4 className="text-base font-semibold text-[#172B4D]">{title}</h4>
      {description && <p className="mt-1 max-w-sm text-sm text-[#8492A6]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ---------------- PAGINATION ---------------- */
export function Pagination({ page, totalPages, onPageChange, totalItems }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7ECF2] px-5 py-3.5 text-xs text-[#8492A6]">
      <span>
        Page <strong className="text-[#172B4D]">{page}</strong> of{' '}
        <strong className="text-[#172B4D]">{totalPages}</strong>
        {totalItems !== undefined ? ` (${totalItems} items)` : ''}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="xs"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </Button>
        <Button
          size="xs"
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

/* ---------------- SKELETON ---------------- */
export function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={cn('animate-pulse rounded-lg bg-[#E7ECF2]', className)} />;
}

/* ---------------- PAGE HEADER ---------------- */
export function PageHeader({ title, subtitle, actions, className = '' }) {
  return (
    <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-4', className)}>
      <div>
        <h1 className="text-[24px] font-bold tracking-tight text-[#0B1930] sm:text-[28px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-[#8492A6]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

/* ---------------- TOOLTIP ---------------- */
export function Tooltip({ text, children }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span className="pointer-events-none absolute -top-9 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#0B1930] px-2.5 py-1 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100">
        {text}
      </span>
    </span>
  );
}

/* ---------------- DROPDOWN ---------------- */
export function Dropdown({ trigger, children, align = 'right', className = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <div ref={ref} className="relative inline-block">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div
          onClick={() => setOpen(false)}
          className={cn(
            'animate-fade-slide absolute z-40 mt-2 min-w-[210px] rounded-[14px] border border-[#E7ECF2] bg-white p-1.5 shadow-xl',
            align === 'right' ? 'right-0' : 'left-0',
            className
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/* ---------------- TOAST CONTAINER ---------------- */
export function ToastContainer({ toasts, onDismiss }) {
  if (!toasts?.length) return null;
  const icons = {
    success: <CheckCircle2 className="h-5 w-5 text-[#24A47F] shrink-0" />,
    error: <AlertCircle className="h-5 w-5 text-[#E56B70] shrink-0" />,
    warning: <AlertTriangle className="h-5 w-5 text-[#F2B84B] shrink-0" />,
    info: <Info className="h-5 w-5 text-[#65B9E8] shrink-0" />,
  };
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2.5 no-print">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="animate-toast-in flex items-start gap-3 rounded-[14px] border border-[#E7ECF2] bg-white p-3.5 shadow-xl"
        >
          {icons[t.type] || icons.info}
          <div className="min-w-0 flex-1">
            {t.title && <p className="text-xs font-semibold text-[#0B1930]">{t.title}</p>}
            <p className="text-[13px] text-[#172B4D] leading-snug">{t.message}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="text-[#8492A6] hover:text-[#172B4D]"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
