import { useState, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Stethoscope,
  FileText,
  CheckCircle2,
  XCircle,
  Download,
  Eye,
  Clock,
  FilePlus2,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { AppDataContext } from '../../context/AppDataContext';
import { NotificationContext } from '../../context/NotificationContext';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { formatDate } from '../../utils/dateUtils';

export function ClinicRequestDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const notif = useContext(NotificationContext);
  const {
    requests = [],
    verifyRequestDocument,
    approveClinicRequest,
    updateRequestStatus,
  } = useContext(AppDataContext);

  const request = requests.find((r) => r.id === id);

  const [previewDoc, setPreviewDoc] = useState(null);
  const [docRemarks, setDocRemarks] = useState({});
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [moreDocsOpen, setMoreDocsOpen] = useState(false);
  const [moreDocsNote, setMoreDocsNote] = useState('');

  if (!request) {
    return (
      <DashboardLayout title="Request Not Found" breadcrumbs={[{ label: 'Clinic Requests', to: '/clinics/requests' }, { label: id }]}>
        <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-10 text-center">
          <p className="text-lg font-semibold text-[#0B1930]">Clinic request {id} was not found.</p>
          <Button variant="primary" className="mt-4" onClick={() => navigate('/clinics/requests')}>
            Back to Clinic Requests
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const finalized = request.requestStatus === 'Approved' || request.requestStatus === 'Rejected';

  const handleDownloadDemoDoc = (doc) => {
    const content = `DentFlow SaaS — Demo Document Placeholder\nDocument: ${doc.name}\nFile: ${doc.fileName}\nClinic: ${request.clinicName}\nStatus: ${doc.status}\nUploaded: ${doc.uploadedAt}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.fileName.replace(/\.pdf$/i, '.txt');
    a.click();
    URL.revokeObjectURL(url);
    notif?.showToast(`Downloaded demo copy of ${doc.fileName}.`, 'info');
  };

  return (
    <DashboardLayout
      title={request.clinicName}
      breadcrumbs={[
        { label: 'Clinic Management', to: '/clinics' },
        { label: 'Clinic Requests', to: '/clinics/requests' },
        { label: request.id },
      ]}
    >
      {/* Top Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => navigate('/clinics/requests')} aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#65B9E8] bg-[#EAF6FC] px-2.5 py-0.5 rounded-full">
                {request.clinicId || request.id}
              </span>
              <StatusBadge status={request.requestStatus} />
              <StatusBadge status={`Docs: ${request.documentsStatus}`} />
            </div>
            <p className="text-xs text-[#8492A6] mt-1">
              Submitted on {formatDate(request.registrationDate)} • {request.city}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!finalized && hasPermission('clinics.verifyDocs') && (
            <Button
              variant="outline"
              size="sm"
              icon={Clock}
              onClick={() => updateRequestStatus(request.id, 'Pending', 'Saved as pending review', user?.name)}
            >
              Save as Pending
            </Button>
          )}
          {!finalized && hasPermission('clinics.verifyDocs') && (
            <Button
              variant="secondary"
              size="sm"
              icon={FilePlus2}
              onClick={() => {
                setMoreDocsNote('');
                setMoreDocsOpen(true);
              }}
            >
              Request Documents
            </Button>
          )}
          {!finalized && hasPermission('clinics.reject') && (
            <Button
              variant="dangerOutline"
              size="sm"
              icon={XCircle}
              onClick={() => {
                setRejectReason('');
                setRejectOpen(true);
              }}
            >
              Reject Clinic
            </Button>
          )}
          {!finalized && hasPermission('clinics.approve') && (
            <Button
              variant="success"
              size="sm"
              icon={CheckCircle2}
              onClick={() => setApproveOpen(true)}
            >
              Approve Clinic
            </Button>
          )}
          {request.clinicId && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/clinics/${request.clinicId}`)}
            >
              View Clinic Profile
            </Button>
          )}
        </div>
      </div>

      {request.rejectionReason && (
        <div className="mb-5 p-4 rounded-[14px] bg-[#FDEEEF] border border-[#E56B70]/30 text-sm text-[#C64B50]">
          <strong>Rejection Reason:</strong> {request.rejectionReason}
        </div>
      )}

      {/* Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        {/* A. Clinic Information */}
        <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#E7ECF2]">
            <div className="h-9 w-9 rounded-[10px] bg-[#EAF6FC] text-[#142B4A] flex items-center justify-center">
              <Building2 className="h-4.5 w-4.5" />
            </div>
            <h3 className="text-[16px] font-semibold text-[#0B1930]">Clinic Information</h3>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3.5 text-sm">
            <div>
              <dt className="text-xs text-[#8492A6]">Clinic Name</dt>
              <dd className="font-medium text-[#0B1930] mt-0.5">{request.clinicName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">Registration Number</dt>
              <dd className="font-mono text-[13px] font-medium text-[#172B4D] mt-0.5">{request.regNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">Clinic Type</dt>
              <dd className="font-medium text-[#172B4D] mt-0.5">{request.clinicType}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">Number of Branches</dt>
              <dd className="font-medium text-[#172B4D] mt-0.5">{request.branches}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">Contact Number</dt>
              <dd className="font-medium text-[#172B4D] mt-0.5">{request.contact}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">Email Address</dt>
              <dd className="font-medium text-[#172B4D] mt-0.5 break-all">{request.email}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#8492A6]">Clinic Address</dt>
              <dd className="font-medium text-[#172B4D] mt-0.5">{request.address}</dd>
            </div>
          </dl>
        </div>

        {/* B. Doctor Information */}
        <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#E7ECF2]">
            <div className="h-9 w-9 rounded-[10px] bg-[#EAF6FC] text-[#142B4A] flex items-center justify-center">
              <Stethoscope className="h-4.5 w-4.5" />
            </div>
            <h3 className="text-[16px] font-semibold text-[#0B1930]">Doctor / Owner Information</h3>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3.5 text-sm">
            <div>
              <dt className="text-xs text-[#8492A6]">Doctor Name</dt>
              <dd className="font-medium text-[#0B1930] mt-0.5">{request.doctorInfo?.name || request.doctorName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">DCI Registration No.</dt>
              <dd className="font-mono text-[13px] font-medium text-[#172B4D] mt-0.5">{request.doctorInfo?.regNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">Specialization</dt>
              <dd className="font-medium text-[#172B4D] mt-0.5">{request.doctorInfo?.specialization}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">Qualification</dt>
              <dd className="font-medium text-[#172B4D] mt-0.5">{request.doctorInfo?.qualification}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">Contact Number</dt>
              <dd className="font-medium text-[#172B4D] mt-0.5">{request.doctorInfo?.contact}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#8492A6]">Email</dt>
              <dd className="font-medium text-[#172B4D] mt-0.5 break-all">{request.doctorInfo?.email}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* C. Documents Verification */}
      <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6 mb-6">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E7ECF2]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-[10px] bg-[#EAF6FC] text-[#142B4A] flex items-center justify-center">
              <FileText className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-[16px] font-semibold text-[#0B1930]">Documents Verification</h3>
              <p className="text-xs text-[#8492A6]">Preview, download, verify, or reject individual uploaded certificates.</p>
            </div>
          </div>
          <StatusBadge status={request.documentsStatus} />
        </div>

        <div className="space-y-4">
          {request.documents.map((doc) => (
            <div
              key={doc.id}
              className="p-4 rounded-[14px] border border-[#E7ECF2] bg-[#F7F9FC]/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[#0B1930]">{doc.name}</p>
                  <StatusBadge status={doc.status} />
                </div>
                <p className="text-xs text-[#8492A6] mt-1">
                  {doc.fileName} • Uploaded {formatDate(doc.uploadedAt)}
                </p>
                <input
                  type="text"
                  placeholder="Add verification remark..."
                  value={docRemarks[doc.id] !== undefined ? docRemarks[doc.id] : doc.remarks || ''}
                  onChange={(e) => setDocRemarks((prev) => ({ ...prev, [doc.id]: e.target.value }))}
                  disabled={!hasPermission('clinics.verifyDocs')}
                  className="mt-2.5 w-full max-w-md h-9 px-3 rounded-[9px] bg-white border border-[#E7ECF2] text-xs text-[#172B4D] focus:outline-none focus:border-[#65B9E8]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" icon={Eye} onClick={() => setPreviewDoc(doc)}>
                  Preview
                </Button>
                <Button variant="outline" size="sm" icon={Download} onClick={() => handleDownloadDemoDoc(doc)}>
                  Download
                </Button>
                {hasPermission('clinics.verifyDocs') && (
                  <>
                    <Button
                      variant="success"
                      size="sm"
                      icon={CheckCircle2}
                      onClick={() =>
                        verifyRequestDocument(request.id, doc.id, 'Verified', docRemarks[doc.id] ?? doc.remarks, user?.name)
                      }
                    >
                      Verify
                    </Button>
                    <Button
                      variant="dangerOutline"
                      size="sm"
                      icon={XCircle}
                      onClick={() =>
                        verifyRequestDocument(request.id, doc.id, 'Rejected', docRemarks[doc.id] ?? doc.remarks, user?.name)
                      }
                    >
                      Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Request History */}
      <div className="bg-white rounded-[16px] border border-[#E7ECF2] p-5 sm:p-6">
        <h3 className="text-[16px] font-semibold text-[#0B1930] mb-4">Request Audit History</h3>
        <div className="space-y-3">
          {(request.history || []).map((h, i) => (
            <div key={i} className="flex items-start gap-3 text-sm">
              <span className="mt-1.5 h-2 w-2 rounded-full bg-[#65B9E8] shrink-0" />
              <div>
                <p className="text-[#172B4D] font-medium">{h.action}</p>
                <p className="text-xs text-[#8492A6]">
                  {h.date} • By {h.by}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.name || 'Document Preview'}
        subtitle={previewDoc?.fileName}
        size="md"
        footer={
          <Button variant="primary" icon={Download} onClick={() => handleDownloadDemoDoc(previewDoc)}>
            Download Copy
          </Button>
        }
      >
        <div className="rounded-[12px] border border-dashed border-[#CBD5E1] bg-[#F7F9FC] p-8 text-center">
          <FileText className="h-12 w-12 text-[#65B9E8] mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#0B1930]">Simulated Document Preview</p>
          <p className="text-xs text-[#8492A6] mt-1 max-w-sm mx-auto">
            In production, this viewer renders the uploaded PDF/image scan for{' '}
            <strong>{previewDoc?.name}</strong> belonging to {request.clinicName}.
          </p>
          <div className="mt-4 inline-flex items-center gap-2">
            <StatusBadge status={previewDoc?.status || 'Pending'} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        onConfirm={() => {
          const newId = approveClinicRequest(request.id, user?.name);
          setApproveOpen(false);
          if (newId) navigate(`/clinics/${newId}`);
        }}
        title="Approve Clinic & Activate Free Trial"
        message={`This will generate a unique Clinic ID for ${request.clinicName}, mark all documents verified, activate clinic portal access, and initiate the configured 1-month free trial.`}
        confirmLabel="Approve Clinic"
        variant="success"
      />

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject Clinic Request"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={!rejectReason.trim()}
              onClick={() => {
                updateRequestStatus(request.id, 'Rejected', rejectReason.trim(), user?.name);
                setRejectOpen(false);
              }}
            >
              Confirm Rejection
            </Button>
          </>
        }
      >
        <textarea
          rows={4}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Required rejection reason..."
          className="w-full rounded-[10px] border border-[#E7ECF2] p-3 text-sm focus:outline-none focus:border-[#65B9E8]"
        />
      </Modal>

      <Modal
        open={moreDocsOpen}
        onClose={() => setMoreDocsOpen(false)}
        title="Request Additional Documents"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setMoreDocsOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!moreDocsNote.trim()}
              onClick={() => {
                updateRequestStatus(request.id, 'Documents Required', moreDocsNote.trim(), user?.name);
                setMoreDocsOpen(false);
              }}
            >
              Submit Request
            </Button>
          </>
        }
      >
        <textarea
          rows={4}
          value={moreDocsNote}
          onChange={(e) => setMoreDocsNote(e.target.value)}
          placeholder="List missing or unclear documents..."
          className="w-full rounded-[10px] border border-[#E7ECF2] p-3 text-sm focus:outline-none focus:border-[#65B9E8]"
        />
      </Modal>
    </DashboardLayout>
  );
}
