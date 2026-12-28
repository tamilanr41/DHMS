import { useState, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, Lock, Paperclip, CheckCircle2, Archive } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { formatDate } from '../../utils/dateUtils';

export function TicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const { tickets = [], members = [], replyToTicket, updateTicket } = useContext(AppDataContext);

  const ticket = tickets.find((t) => t.id === id);
  const [replyText, setReplyText] = useState('');
  const [isInternal, setIsInternal] = useState(false);

  if (!ticket) {
    return (
      <DashboardLayout title="Ticket Not Found" breadcrumbs={[{ label: 'Support Tickets', to: '/support/tickets' }]}>
        <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-10 text-center">
          <p className="font-semibold text-[#0B1930]">Ticket {id} not found.</p>
          <Button variant="primary" className="mt-4" onClick={() => navigate('/support/tickets')}>
            Back to Support Tickets
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const handleSend = (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    replyToTicket(ticket.id, {
      text: replyText.trim(),
      isInternal,
      sender: `${user?.name || 'Super Admin'} (${isInternal ? 'Internal' : user?.role || 'Admin'})`,
    });
    setReplyText('');
  };

  return (
    <DashboardLayout
      title={ticket.id}
      breadcrumbs={[
        { label: 'Support Management', to: '/support/tickets' },
        { label: ticket.id },
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => navigate('/support/tickets')} aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={ticket.status} />
              <StatusBadge status={ticket.priority} />
              <span className="text-xs text-[#8492A6]">{ticket.category}</span>
            </div>
            <h2 className="text-lg font-bold text-[#0B1930] mt-1">{ticket.subject}</h2>
          </div>
        </div>
        {hasPermission('support.resolve') && (
          <div className="flex gap-2">
            {ticket.status !== 'Resolved' && (
              <Button
                variant="success"
                size="sm"
                icon={CheckCircle2}
                onClick={() => updateTicket(ticket.id, { status: 'Resolved' }, user?.name)}
              >
                Mark as Resolved
              </Button>
            )}
            {ticket.status !== 'Closed' && (
              <Button
                variant="outline"
                size="sm"
                icon={Archive}
                onClick={() => updateTicket(ticket.id, { status: 'Closed' }, user?.name)}
              >
                Close Ticket
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Conversation Panel */}
        <div className="xl:col-span-8 flex flex-col gap-5">
          {/* Original issue */}
          <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8492A6] mb-2">
              Issue Description
            </p>
            <p className="text-sm text-[#172B4D] leading-relaxed">{ticket.description}</p>
            {ticket.attachments?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {ticket.attachments.map((file, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-[#F7F9FC] border border-[#E7ECF2] text-xs text-[#142B4A] font-medium"
                  >
                    <Paperclip className="h-3.5 w-3.5 text-[#65B9E8]" />
                    {file}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Conversation thread */}
          <div className="bg-white rounded-[16px] border border-[#E7ECF2] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E7ECF2]">
              <h3 className="text-[15px] font-semibold text-[#0B1930]">Conversation History</h3>
            </div>
            <div className="p-5 space-y-4 max-h-[420px] overflow-y-auto">
              {(ticket.messages || []).map((msg) => (
                <div
                  key={msg.id}
                  className={`p-4 rounded-[14px] border text-sm ${
                    msg.isInternal
                      ? 'bg-[#FEF7E6]/70 border-[#F2B84B]/40'
                      : msg.role === 'admin'
                      ? 'bg-[#EAF6FC]/65 border-[#65B9E8]/35 ml-6'
                      : 'bg-[#F7F9FC] border-[#E7ECF2] mr-6'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-semibold text-[#0B1930] text-xs flex items-center gap-1.5">
                      {msg.isInternal && <Lock className="h-3.5 w-3.5 text-[#B47E14]" />}
                      {msg.sender}
                      {msg.isInternal && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F2B84B]/25 text-[#B47E14] text-[10px]">
                          Internal Note
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-[#8492A6]">{msg.time}</span>
                  </div>
                  <p className="text-[#172B4D] leading-relaxed">{msg.text}</p>
                </div>
              ))}
            </div>

            {hasPermission('support.reply') && (
              <form onSubmit={handleSend} className="p-4 border-t border-[#E7ECF2] bg-[#F7F9FC]/60 space-y-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsInternal(false)}
                    className={`px-3 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer ${
                      !isInternal ? 'bg-[#142B4A] text-white' : 'bg-white text-[#8492A6] border border-[#E7ECF2]'
                    }`}
                  >
                    Reply to Clinic
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsInternal(true)}
                    className={`px-3 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer inline-flex items-center gap-1 ${
                      isInternal ? 'bg-[#F2B84B] text-[#0B1930]' : 'bg-white text-[#8492A6] border border-[#E7ECF2]'
                    }`}
                  >
                    <Lock className="h-3 w-3" /> Add Internal Note
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={isInternal ? 'Write a private note visible only to platform admins...' : 'Write a response to the clinic owner...'}
                  className="w-full rounded-[10px] border border-[#E7ECF2] bg-white p-3 text-sm focus:outline-none focus:border-[#65B9E8]"
                />
                <div className="flex justify-end">
                  <Button type="submit" variant={isInternal ? 'secondary' : 'primary'} icon={Send} disabled={!replyText.trim()}>
                    {isInternal ? 'Save Internal Note' : 'Send Reply'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Right Metadata Sidebar */}
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 space-y-4">
            <h3 className="text-[15px] font-semibold text-[#0B1930] pb-2 border-b border-[#E7ECF2]">
              Ticket Controls
            </h3>
            <Select
              label="Assigned Admin"
              value={ticket.assignedTo}
              onChange={(e) => updateTicket(ticket.id, { assignedTo: e.target.value }, user?.name)}
              placeholder=""
              options={members.map((m) => m.name)}
            />
            <Select
              label="Priority"
              value={ticket.priority}
              onChange={(e) => updateTicket(ticket.id, { priority: e.target.value }, user?.name)}
              placeholder=""
              options={['Low', 'Medium', 'High', 'Urgent']}
            />
            <Select
              label="Ticket Status"
              value={ticket.status}
              onChange={(e) => updateTicket(ticket.id, { status: e.target.value }, user?.name)}
              placeholder=""
              options={['New', 'Open', 'In Progress', 'Waiting for Response', 'Resolved', 'Closed']}
            />
          </div>

          <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 space-y-3 text-sm">
            <h3 className="text-[15px] font-semibold text-[#0B1930] pb-2 border-b border-[#E7ECF2]">
              Clinic Details
            </h3>
            <div className="flex justify-between"><span className="text-[#8492A6]">Clinic ID</span><span className="font-mono font-semibold text-[#142B4A]">{ticket.clinicId}</span></div>
            <div className="flex justify-between"><span className="text-[#8492A6]">Clinic</span><span className="font-medium text-right">{ticket.clinicName}</span></div>
            <div className="flex justify-between"><span className="text-[#8492A6]">Raised By</span><span className="font-medium">{ticket.raisedBy}</span></div>
            <div className="flex justify-between"><span className="text-[#8492A6]">Created</span><span className="font-medium">{formatDate(ticket.createdDate)}</span></div>
            <Button
              variant="secondary"
              size="sm"
              className="w-full mt-2"
              onClick={() => navigate(`/clinics/${ticket.clinicId}`)}
            >
              View Clinic Profile
            </Button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
