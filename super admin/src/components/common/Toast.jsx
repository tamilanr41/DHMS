import { useContext } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { NotificationContext } from '../../context/NotificationContext';

const STYLES = {
  success: {
    border: 'border-[#24A47F]/30',
    iconBg: 'bg-[#E9F7F2] text-[#24A47F]',
    Icon: CheckCircle2,
  },
  error: {
    border: 'border-[#E56B70]/35',
    iconBg: 'bg-[#FDEEEF] text-[#E56B70]',
    Icon: AlertCircle,
  },
  warning: {
    border: 'border-[#F2B84B]/40',
    iconBg: 'bg-[#FEF7E6] text-[#B47E14]',
    Icon: AlertTriangle,
  },
  info: {
    border: 'border-[#65B9E8]/40',
    iconBg: 'bg-[#EAF6FC] text-[#142B4A]',
    Icon: Info,
  },
};

export function ToastContainer() {
  const ctx = useContext(NotificationContext);
  if (!ctx || ctx.toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {ctx.toasts.map((toast) => {
        const s = STYLES[toast.type] || STYLES.success;
        const Icon = s.Icon;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto bg-white border ${s.border} rounded-[14px] shadow-lg p-3.5 flex items-start gap-3 transition-all duration-200`}
          >
            <div className={`h-8 w-8 rounded-[10px] shrink-0 flex items-center justify-center ${s.iconBg}`}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              {toast.title && (
                <p className="text-[13px] font-semibold text-[#0B1930]">{toast.title}</p>
              )}
              <p className="text-[13px] text-[#172B4D] leading-snug">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => ctx.dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#8492A6] hover:text-[#172B4D] p-1 rounded-[6px] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
