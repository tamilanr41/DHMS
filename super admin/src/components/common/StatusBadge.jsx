const STATUS_MAP = {
  // Success
  active: { bg: 'bg-[#E9F7F2]', text: 'text-[#1E8768]', dot: 'bg-[#24A47F]' },
  approved: { bg: 'bg-[#E9F7F2]', text: 'text-[#1E8768]', dot: 'bg-[#24A47F]' },
  verified: { bg: 'bg-[#E9F7F2]', text: 'text-[#1E8768]', dot: 'bg-[#24A47F]' },
  successful: { bg: 'bg-[#E9F7F2]', text: 'text-[#1E8768]', dot: 'bg-[#24A47F]' },
  paid: { bg: 'bg-[#E9F7F2]', text: 'text-[#1E8768]', dot: 'bg-[#24A47F]' },
  resolved: { bg: 'bg-[#E9F7F2]', text: 'text-[#1E8768]', dot: 'bg-[#24A47F]' },
  completed: { bg: 'bg-[#E9F7F2]', text: 'text-[#1E8768]', dot: 'bg-[#24A47F]' },

  // Warning
  pending: { bg: 'bg-[#FEF7E6]', text: 'text-[#B47E14]', dot: 'bg-[#F2B84B]' },
  'under review': { bg: 'bg-[#FEF7E6]', text: 'text-[#B47E14]', dot: 'bg-[#F2B84B]' },
  'documents required': { bg: 'bg-[#FEF7E6]', text: 'text-[#B47E14]', dot: 'bg-[#F2B84B]' },
  'waiting for response': { bg: 'bg-[#FEF7E6]', text: 'text-[#B47E14]', dot: 'bg-[#F2B84B]' },
  'expiring soon': { bg: 'bg-[#FEF7E6]', text: 'text-[#B47E14]', dot: 'bg-[#F2B84B]' },
  medium: { bg: 'bg-[#FEF7E6]', text: 'text-[#B47E14]', dot: 'bg-[#F2B84B]' },
  high: { bg: 'bg-[#FDEEEF]', text: 'text-[#C64B50]', dot: 'bg-[#E56B70]' },

  // Error
  rejected: { bg: 'bg-[#FDEEEF]', text: 'text-[#C64B50]', dot: 'bg-[#E56B70]' },
  failed: { bg: 'bg-[#FDEEEF]', text: 'text-[#C64B50]', dot: 'bg-[#E56B70]' },
  expired: { bg: 'bg-[#FDEEEF]', text: 'text-[#C64B50]', dot: 'bg-[#E56B70]' },
  suspended: { bg: 'bg-[#FDEEEF]', text: 'text-[#C64B50]', dot: 'bg-[#E56B70]' },
  overdue: { bg: 'bg-[#FDEEEF]', text: 'text-[#C64B50]', dot: 'bg-[#E56B70]' },
  cancelled: { bg: 'bg-[#FDEEEF]', text: 'text-[#C64B50]', dot: 'bg-[#E56B70]' },
  urgent: { bg: 'bg-[#FDEEEF]', text: 'text-[#B73A40]', dot: 'bg-[#E56B70]' },

  // Info / Sky Blue
  'free trial': { bg: 'bg-[#EAF6FC]', text: 'text-[#142B4A]', dot: 'bg-[#65B9E8]' },
  free: { bg: 'bg-[#EAF6FC]', text: 'text-[#142B4A]', dot: 'bg-[#65B9E8]' },
  new: { bg: 'bg-[#EAF6FC]', text: 'text-[#142B4A]', dot: 'bg-[#65B9E8]' },
  open: { bg: 'bg-[#EAF6FC]', text: 'text-[#142B4A]', dot: 'bg-[#65B9E8]' },
  'in progress': { bg: 'bg-[#EAF6FC]', text: 'text-[#142B4A]', dot: 'bg-[#65B9E8]' },
  refunded: { bg: 'bg-[#EAF6FC]', text: 'text-[#142B4A]', dot: 'bg-[#65B9E8]' },
  low: { bg: 'bg-[#EAF6FC]', text: 'text-[#142B4A]', dot: 'bg-[#65B9E8]' },

  // Neutral
  inactive: { bg: 'bg-[#F1F5F9]', text: 'text-[#526277]', dot: 'bg-[#8492A6]' },
  closed: { bg: 'bg-[#F1F5F9]', text: 'text-[#526277]', dot: 'bg-[#8492A6]' },
  'super admin': { bg: 'bg-[#142B4A]', text: 'text-white', dot: 'bg-[#65B9E8]' },
  admin: { bg: 'bg-[#EAF6FC]', text: 'text-[#142B4A]', dot: 'bg-[#142B4A]' },
};

export function StatusBadge({ status, showDot = true, className = '' }) {
  const key = String(status || '').trim().toLowerCase();
  const style = STATUS_MAP[key] || {
    bg: 'bg-[#F1F5F9]',
    text: 'text-[#526277]',
    dot: 'bg-[#8492A6]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${style.bg} ${style.text} ${className}`}
    >
      {showDot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} />}
      {status}
    </span>
  );
}
