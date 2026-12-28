import { useState, useEffect } from 'react';
import { MessageCircle, Mail, Copy, Check, Info } from 'lucide-react';
import { Modal, Button, Input, Textarea } from '../ui';
import { communicationService } from '../../services/api';
import { useApp } from '../../context/AppContext';

export function ShareModal({ open, onClose, channel = 'whatsapp', recipientPhone = '', recipientEmail = '', subject = '', template = '', entityId = '' }) {
  const { pushToast } = useApp();
  const [phone, setPhone] = useState(recipientPhone);
  const [email, setEmail] = useState(recipientEmail);
  const [mailSubject, setMailSubject] = useState(subject);
  const [body, setBody] = useState(template);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resultNote, setResultNote] = useState(null);

  useEffect(() => {
    setPhone(recipientPhone);
    setEmail(recipientEmail);
    setMailSubject(subject);
    setBody(template);
    setResultNote(null);
    setCopied(false);
  }, [recipientPhone, recipientEmail, subject, template, open]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      pushToast('Message template copied to clipboard.', 'info');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast('Could not copy automatically. Select and copy manually.', 'warning');
    }
  };

  const handlePrepare = async () => {
    setSending(true);
    try {
      const res =
        channel === 'whatsapp'
          ? await communicationService.sendWhatsApp({ recipientPhone: phone, template: body, entityId })
          : await communicationService.sendEmail({ recipientEmail: email, subject: mailSubject, body, entityId });
      setResultNote(res.message);
      pushToast(`${res.channel} template prepared (not externally sent in demo mode).`, 'info');
    } finally {
      setSending(false);
    }
  };

  const isWA = channel === 'whatsapp';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isWA ? 'Prepare WhatsApp Message' : 'Prepare Email Message'}
      subtitle={`Integration-ready template for ${entityId || 'record'}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleCopy}>
            {copied ? <Check className="h-4 w-4 text-[#24A47F]" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy Template'}
          </Button>
          <Button variant="primary" loading={sending} onClick={handlePrepare}>
            {isWA ? <MessageCircle className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
            {isWA ? 'Queue WhatsApp Draft' : 'Queue Email Draft'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-[12px] border border-[#CAE6F6] bg-[#EAF6FC] p-3 text-xs text-[#145880]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#142B4A]" />
          <p>
            No live {isWA ? 'WhatsApp Business' : 'SMTP / Email'} provider is connected in this frontend build.
            You can review, copy, or prepare this formatted draft via the service layer.
          </p>
        </div>

        {isWA ? (
          <Input label="Recipient WhatsApp Number" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98XXXXXXXX" />
        ) : (
          <>
            <Input label="Recipient Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="patient@example.com" />
            <Input label="Email Subject" value={mailSubject} onChange={(e) => setMailSubject(e.target.value)} />
          </>
        )}

        <Textarea label="Message Template" rows={8} value={body} onChange={(e) => setBody(e.target.value)} className="font-mono text-xs" />

        {resultNote && (
          <div className="rounded-[12px] border border-[#F8E2B3] bg-[#FEF6E6] p-3 text-xs text-[#9E6B0C]">
            {resultNote}
          </div>
        )}
      </div>
    </Modal>
  );
}
