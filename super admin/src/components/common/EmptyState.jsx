import { Inbox } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No records found',
  description = 'Try adjusting your search or filter criteria.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="h-12 w-12 rounded-[14px] bg-[#EAF6FC] text-[#142B4A] flex items-center justify-center mb-3.5">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-[15px] font-semibold text-[#172B4D]">{title}</h4>
      <p className="text-[13px] text-[#8492A6] mt-1 max-w-sm">{description}</p>
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
