import { useState, useEffect, useMemo } from 'react';
import {
  MessageCircle,
  Send,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  Clock,
  Sparkles,
  Phone,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { whatsappApi } from '../../services/api';
import { PageHeader, Button, Badge, Input, Select, Textarea } from '../../components/ui';
import { ReportExportMenu } from '../../components/ui/ReportExportMenu';

const TEMPLATE_PRESETS = [
  { key: 'appointment_confirm', label: 'Appointment Confirmation' },
  { key: 'appointment_reminder', label: 'Next-Day Reminder' },
  { key: 'doctor_checkin_alert', label: 'Doctor Check-in Alert' },
  { key: 'prescription_ready', label: 'Prescription Ready' },
  { key: 'payment_receipt', label: 'Payment Receipt' },
  { key: 'recall_6month', label: '6-Month Recall Checkup' },
];

export function WhatsAppPage() {
  const { patients = [], appointments = [], pushToast, currentClinic } = useApp();

  const [status, setStatus] = useState({ mode: 'wa_me_link', configured: false });
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [templateType, setTemplateType] = useState('appointment_confirm');
  const [customMessage, setCustomMessage] = useState('');
  const [sending, setSending] = useState(false);

  const clinicName = currentClinic?.name || 'ZhanX DentalCare';

  const loadData = async () => {
    setLoadingLogs(true);
    try {
      const [sRes, lRes] = await Promise.all([whatsappApi.status(), whatsappApi.logs()]);
      if (sRes?.ok) setStatus(sRes);
      if (lRes?.ok) setLogs(lRes.data || []);
    } catch {
      // Backend might be offline or user token expired
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) || null,
    [patients, selectedPatientId]
  );

  useEffect(() => {
    if (selectedPatient) {
      setRecipientName(selectedPatient.name || '');
      setRecipientPhone(selectedPatient.phone || '');
    }
  }, [selectedPatient]);

  const handleTemplateChange = (key) => {
    setTemplateType(key);
    setCustomMessage('');
  };

  const latestApt = useMemo(
    () => appointments.find((a) => a.patientId === selectedPatientId) || null,
    [appointments, selectedPatientId]
  );

  const handleSend = async (e) => {
    e.preventDefault();
    if (!recipientPhone.trim()) {
      pushToast?.('Please enter a valid WhatsApp phone number.', 'error');
      return;
    }

    setSending(true);
    try {
      const res = await whatsappApi.send({
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        templateType,
        customMessage: customMessage.trim(),
        variables: {
          patientName: recipientName.trim() || 'Patient',
          clinicName,
          date: latestApt?.date || 'Tomorrow',
          time: latestApt?.time || '10:30 AM',
          doctorName: latestApt?.doctorName || 'Dr. Aarav Sharma',
          treatment: latestApt?.type || 'Dental Consultation',
          amount: 1500,
          balance: 0,
        },
      });

      const log = res?.data;
      if (log) {
        setLogs((prev) => [log, ...prev]);
        if (log.provider === 'wa_me_link' && log.wa_link) {
          window.open(log.wa_link, '_blank', 'noopener,noreferrer');
          pushToast?.('WhatsApp link opened & logged in PostgreSQL!', 'success');
        } else if (log.status === 'Sent') {
          pushToast?.('WhatsApp message sent via Cloud API!', 'success');
        } else {
          pushToast?.('Message logged (check Cloud API credentials if failed).', 'warning');
        }
        setCustomMessage('');
      }
    } catch (err) {
      pushToast?.(err.message || 'Failed to send WhatsApp message.', 'error');
    } finally {
      setSending(false);
    }
  };

  const sentCount = logs.filter((l) => l.status === 'Sent').length;
  const preparedCount = logs.filter((l) => l.status === 'Prepared').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="WhatsApp Automation"
        subtitle="Send instant appointment reminders, doctor check-in alerts, prescriptions, and 6-month recalls."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={status.configured ? 'success' : 'info'} dot>
              {status.configured ? 'Meta Cloud API Active' : 'Instant wa.me + DB Log Mode'}
            </Badge>
            <ReportExportMenu
              title="WhatsApp Automation Logs"
              filename="whatsapp-logs"
              columns={[
                { key: 'id', label: 'ID' },
                { key: 'recipient_name', label: 'Recipient' },
                { key: 'recipient_phone', label: 'Phone' },
                { key: 'template_type', label: 'Template' },
                { key: 'status', label: 'Status' },
                { key: 'created_by', label: 'Sent By' },
                { key: 'created_at', label: 'Time' },
              ]}
              rows={logs}
              label="Export Logs"
            />
            <Button variant="secondary" size="sm" onClick={loadData}>
              <RefreshCw className={`h-3.5 w-3.5 ${loadingLogs ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          </div>
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Total Logged</p>
            <p className="mt-1 text-3xl font-extrabold text-[#061229]">{logs.length}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#10b981] to-[#059669] text-white shadow-[0_6px_16px_-4px_rgba(5,150,105,0.45)]">
            <MessageCircle className="h-5 w-5" />
          </span>
        </div>
        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">API Delivered</p>
            <p className="mt-1 text-3xl font-extrabold text-[#061229]">{sentCount}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)]">
            <CheckCircle2 className="h-5 w-5" />
          </span>
        </div>
        <div className="card-surface card-surface-hover flex items-center justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">wa.me Links Ready</p>
            <p className="mt-1 text-3xl font-extrabold text-[#061229]">{preparedCount}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0f172a] to-[#1e3a8a] text-white shadow-[0_6px_16px_-4px_rgba(30,58,138,0.45)]">
            <Clock className="h-5 w-5" />
          </span>
        </div>
      </div>

      {/* Composer + Templates */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form onSubmit={handleSend} className="card-surface space-y-4 p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[16px] font-bold text-[#061229]">Quick Send Automation</h3>
              <p className="text-xs font-medium text-slate-600">Select patient &amp; template to send</p>
            </div>
          </div>

          <Select
            label="Pick Patient (Auto-fills Phone)"
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
          >
            <option value="">— Manual / Custom Recipient —</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.phone || 'No phone'})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Recipient Name"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Patient / Doctor Name"
            />
            <Input
              label="WhatsApp Number"
              required
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              placeholder="98401 22440"
            />
          </div>

          <Select
            label="Automation Template"
            value={templateType}
            onChange={(e) => handleTemplateChange(e.target.value)}
          >
            {TEMPLATE_PRESETS.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
            <option value="custom">Custom Message</option>
          </Select>

          <Textarea
            label="Custom Override (optional)"
            rows={4}
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            placeholder="Leave blank to auto-generate the selected template with clinic & appointment details..."
          />

          <Button type="submit" variant="success" loading={sending} className="w-full py-2.5">
            <Send className="h-4 w-4" />
            {status.configured ? 'Send via WhatsApp Cloud API' : 'Generate & Open WhatsApp'}
          </Button>
        </form>

        {/* PostgreSQL Message History */}
        <div className="card-surface overflow-hidden lg:col-span-7">
          <div className="border-b border-blue-100 px-5 py-4 flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-bold text-[#061229]">Message History (PostgreSQL)</h3>
              <p className="text-xs font-medium text-slate-600">All automated &amp; manual WhatsApp sends</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead>
                <tr className="border-b border-blue-100 text-[11px] font-bold uppercase tracking-wider">
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Template</th>
                  <th className="px-4 py-3">Message</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50 text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-blue-50/60">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#061229]">{log.recipient_name || '—'}</p>
                      <p className="flex items-center gap-1 text-[11px] text-slate-600">
                        <Phone className="h-3 w-3" /> {log.recipient_phone}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-800">{log.template_type}</td>
                    <td className="px-4 py-3 max-w-[240px] truncate text-slate-700" title={log.message}>
                      {log.message}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={log.status === 'Sent' ? 'success' : log.status === 'Failed' ? 'danger' : 'info'} dot>
                        {log.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {log.wa_link && (
                        <a
                          href={log.wa_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          <ExternalLink className="h-3 w-3" /> Open
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm font-medium text-slate-600">
                      No WhatsApp messages logged yet. Send your first reminder on the left!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
