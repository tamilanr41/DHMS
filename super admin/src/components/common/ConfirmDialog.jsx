import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  message = 'Please confirm you want to proceed with this action.',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  children,
}) {
  const Icon =
    variant === 'success'
      ? CheckCircle2
      : variant === 'info'
      ? Info
      : AlertTriangle;

  const iconWrap =
    variant === 'success'
      ? 'bg-[#E9F7F2] text-[#24A47F]'
      : variant === 'info'
      ? 'bg-[#EAF6FC] text-[#142B4A]'
      : 'bg-[#FDEEEF] text-[#E56B70]';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant === 'danger' ? 'danger' : variant === 'success' ? 'success' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3.5">
        <div className={`h-10 w-10 rounded-[12px] shrink-0 flex items-center justify-center ${iconWrap}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="text-sm text-[#172B4D] leading-relaxed flex-1">
          <p>{message}</p>
          {children && <div className="mt-3">{children}</div>}
        </div>
      </div>
    </Modal>
  );
}
