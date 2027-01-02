import { useState, useContext, useMemo, useEffect } from 'react';
import { adminApi } from '../../services/api';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Eye,
  FileCheck2,
  Check,
  XCircle,
  FilePlus2,
  FileText,
  Download,
  Building2,
  Stethoscope,
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/common/DataTable';
import { FilterDropdown } from '../../components/common/FilterDropdown';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { AppDataContext } from '../../context/AppDataContext';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { exportToCSV } from '../../utils/exportUtils';
import { formatDate } from '../../utils/dateUtils';

const REJECT_REASONS = [
  'Document needed more',
  'Physical visit verification needed',
  'DCI / Clinic registration mismatch',
  'Unclear or expired certificate scan',
];

const FALLBACK_NEW_REQUEST = {
  id: 'REQ-2099',
  clinicId: 'REQ-2099',
  clinicName: 'Vellode Smile Care Clinic',
  doctorName: 'Dr. Karthik Sundaram',
  contact: '+91 98421 55210',
  email: 'karthik@vellodesmile.in',
  clinicType: 'Multi-Specialty Dental Clinic',
  branches: 1,
  address: '14, Main Road, Thenmugam Vellode, Erode, Tamil Nadu 638112',
  city: 'Erode',
  registrationDate: '2026-12-24',
  documentsStatus: 'Pending',
  requestStatus: 'Pending',
  regNumber: 'TN-DEN-2026-9012',
  doctorInfo: {
    name: 'Dr. Karthik Sundaram',
    regNumber: 'DCI-TN-44120',
    specialization: 'Prosthodontics & Implantology',
    qualification: 'BDS, MDS',
    contact: '+91 98421 55210',
    email: 'karthik@vellodesmile.in',
  },
  documents: [
    {
      id: 'DOC-1',
      name: 'Clinic Registration Certificate',
      fileName: 'vellode_clinic_reg.pdf',
      uploadedAt: '2026-12-24',
      status: 'Pending',
      remarks: '',
    },
    {
      id: 'DOC-2',
      name: 'DCI Registration Certificate',
      fileName: 'dr_karthik_dci_cert.pdf',
      uploadedAt: '2026-12-24',
      status: 'Pending',
      remarks: '',
    },
    {
      id: 'DOC-3',
      name: 'Identity Documents',
      fileName: 'karthik_pan_aadhaar.pdf',
      uploadedAt: '2026-12-24',
      status: 'Pending',
      remarks: '',
    },
    {
      id: 'DOC-4',
      name: 'Other Required Documents',
      fileName: 'biomedical_waste_noc.pdf',
      uploadedAt: '2026-12-24',
      status: 'Pending',
      remarks: '',
    },
  ],
  history: [
    {
      action: 'Registration submitted by Clinic Owner',
      date: '2026-12-24 10:15',
      by: 'Clinic Owner',
    },
  ],
};

function buildRequestDocuments(reqItem) {
  if (Array.isArray(reqItem?.documents) && reqItem.documents.length > 0) {
    return reqItem.documents;
  }
  const slug = (reqItem?.clinicName || 'clinic').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const uploaded = reqItem?.registrationDate || '2026-12-23';
  const status = reqItem?.documentsStatus || 'Pending';
  return [
    {
      id: 'DOC-1',
      name: 'Clinic Registration Certificate',
      fileName: `${slug}_clinic_reg.pdf`,
      uploadedAt: uploaded,
      status,
      remarks: '',
    },
    {
      id: 'DOC-2',
      name: 'DCI Registration Certificate',
      fileName: 'doctor_dci_cert.pdf',
      uploadedAt: uploaded,
      status,
      remarks: '',
    },
    {
      id: 'DOC-3',
      name: 'Identity Documents',
      fileName: 'owner_pan_aadhaar.pdf',
      uploadedAt: uploaded,
      status,
      remarks: '',
    },
    {
      id: 'DOC-4',
      name: 'Other Required Documents',
      fileName: 'biomedical_waste_noc.pdf',
      uploadedAt: uploaded,
      status,
      remarks: '',
    },
  ];
}

export function ClinicRequests() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const appData = useContext(AppDataContext) || {};
  const {
    requests = [],
    approveClinicRequest,
    updateRequestStatus,
    verifyRequestDocument,
    pushToast,
  } = appData;

  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [docStatusFilter, setDocStatusFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState(searchParams.get('period') || 'all');

  const [requestOverrides, setRequestOverrides] = useState({});
  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReasonOption, setRejectReasonOption] = useState(REJECT_REASONS[0]);
  const [rejectReason, setRejectReason] = useState('');
  const [docsReqTarget, setDocsReqTarget] = useState(null);
  const [docsReqNote, setDocsReqNote] = useState('');

  const [previewTarget, setPreviewTarget] = useState(null);
  const [docRemarks, setDocRemarks] = useState({});
  const [docStatusOverrides, setDocStatusOverrides] = useState({});
  const [loadedDocsByReq, setLoadedDocsByReq] = useState({});

  const ensureRequestDocsLoaded = async (requestId) => {
    if (!requestId || loadedDocsByReq[requestId]) return;
    try {
      const res = await adminApi.getRequestDocuments(requestId);
      if (Array.isArray(res?.data)) {
        setLoadedDocsByReq((prev) => ({ ...prev, [requestId]: res.data }));
      }
    } catch {
      // Keep metadata fallback
    }
  };

  useEffect(() => {
    if (selectedRequestId) ensureRequestDocsLoaded(selectedRequestId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRequestId]);

  useEffect(() => {
    if (previewTarget?.request?.id) ensureRequestDocsLoaded(previewTarget.request.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewTarget?.request?.id]);

  const baseRequests = useMemo(() => {
    return Array.isArray(requests) ? requests : [];
  }, [requests]);

  const enrichedRequests = useMemo(() => {
    return baseRequests.map((r) => {
      const ov = requestOverrides[r.id];
      if (!ov) return r;
      return {
        ...r,
        requestStatus: ov.requestStatus || r.requestStatus,
        rejectionReason: ov.rejectionReason ?? r.rejectionReason,
        rejectionEmailSentTo: ov.rejectionEmailSentTo ?? r.rejectionEmailSentTo,
        rejectionEmailSentAt: ov.rejectionEmailSentAt ?? r.rejectionEmailSentAt,
      };
    });
  }, [baseRequests, requestOverrides]);

  const selectedRequest = useMemo(
    () => enrichedRequests.find((r) => r.id === selectedRequestId) || null,
    [enrichedRequests, selectedRequestId]
  );

  const cities = useMemo(
    () => [...new Set(enrichedRequests.map((r) => r.city).filter(Boolean))].sort(),
    [enrichedRequests]
  );

  const counts = useMemo(() => {
    const total = enrichedRequests.length;
    const newCount = enrichedRequests.filter(
      (r) => r.requestStatus !== 'Approved' && r.requestStatus !== 'Rejected'
    ).length;
    const approvedCount = enrichedRequests.filter((r) => r.requestStatus === 'Approved').length;
    const rejectedCount = enrichedRequests.filter((r) => r.requestStatus === 'Rejected').length;
    return { total, newCount, approvedCount, rejectedCount };
  }, [enrichedRequests]);

  const filteredRequests = useMemo(() => {
    return enrichedRequests.filter((r) => {
      if (statusFilter === 'New') {
        if (r.requestStatus === 'Approved' || r.requestStatus === 'Rejected') return false;
      } else if (statusFilter && r.requestStatus !== statusFilter) {
        return false;
      }
      if (docStatusFilter && r.documentsStatus !== docStatusFilter) return false;
      if (cityFilter && r.city !== cityFilter) return false;
      if (dateFilter && r.registrationDate !== dateFilter) return false;
      if (periodFilter === 'monthly') {
        const currentYearMonth = new Date().toISOString().slice(0, 7);
        const dStr = String(r.registrationDate || r.submittedDate || '');
        if (!dStr.startsWith(currentYearMonth)) return false;
      }
      return true;
    });
  }, [enrichedRequests, statusFilter, docStatusFilter, cityFilter, dateFilter, periodFilter]);

  const handleExport = (rows) => {
    exportToCSV(
      rows,
      [
        { key: 'id', label: 'Request ID' },
        { key: 'clinicId', label: 'Clinic ID', accessor: (r) => r.clinicId || 'Pending' },
        { key: 'clinicName', label: 'Clinic Name' },
        { key: 'doctorName', label: 'Doctor / Owner Name' },
        { key: 'contact', label: 'Contact Number' },
        { key: 'email', label: 'Email Address' },
        { key: 'clinicType', label: 'Clinic Type' },
        { key: 'city', label: 'City / Location' },
        { key: 'registrationDate', label: 'Registration Date' },
        { key: 'documentsStatus', label: 'Documents Status' },
        { key: 'requestStatus', label: 'Request Status' },
        { key: 'rejectionReason', label: 'Rejection Reason', accessor: (r) => r.rejectionReason || '-' },
      ],
      'clinic-requests.csv'
    );
  };

  const openRejectModal = (reqItem, presetRemark = '') => {
    setRejectTarget(reqItem);
    setRejectReasonOption(REJECT_REASONS[0]);
    setRejectReason(presetRemark);
  };

  const handleAcceptAndGoToAllClinics = (reqItem) => {
    if (!reqItem) return;
    if (typeof approveClinicRequest === 'function') {
      approveClinicRequest(reqItem.id, user?.name);
    }
    setRequestOverrides((prev) => ({
      ...prev,
      [reqItem.id]: {
        ...(prev[reqItem.id] || {}),
        requestStatus: 'Approved',
      },
    }));
    if (typeof pushToast === 'function') {
      pushToast(`${reqItem.clinicName} approved and moved to All Clinics.`, 'success');
    }
    setApproveTarget(null);
    setPreviewTarget(null);
    setSelectedRequestId(null);
    navigate('/clinics');
  };

  const handleConfirmReject = () => {
    if (!rejectTarget) return;
    const finalReason = [rejectReasonOption, rejectReason.trim()].filter(Boolean).join(' — ');
    const sentAt = new Date().toISOString();

    if (typeof updateRequestStatus === 'function') {
      updateRequestStatus(rejectTarget.id, 'Rejected', finalReason, user?.name);
    }

    setRequestOverrides((prev) => ({
      ...prev,
      [rejectTarget.id]: {
        requestStatus: 'Rejected',
        rejectionReason: finalReason,
        rejectionEmailSentTo: rejectTarget.email || 'clinic@example.com',
        rejectionEmailSentAt: sentAt,
      },
    }));

    if (typeof pushToast === 'function') {
      pushToast(
        `Rejection mail sent to ${rejectTarget.email || rejectTarget.clinicName} (${finalReason})`,
        'info'
      );
    }

    setRejectTarget(null);
    setPreviewTarget(null);
    setSelectedRequestId(null);
  };

  const handleDownloadDoc = (reqItem, doc) => {
    if (!reqItem || !doc) return;
    const fileName = doc.fileName || 'document';
    if (doc.dataUrl && (doc.dataUrl.startsWith('data:image/') || doc.dataUrl.startsWith('data:application/pdf'))) {
      const a = document.createElement('a');
      a.href = doc.dataUrl;
      a.download = fileName;
      a.click();
      return;
    }

    const docName = doc.name || 'Clinic Registration Certificate';
    const remarkKey = `${reqItem.id}:${doc.id || 'DOC-1'}`;
    const remark = docRemarks[remarkKey] ?? doc.remarks ?? '';

    const sampleContent = [
      'ZHANX DENTALCARE - CLINIC CERTIFICATE SUMMARY',
      '----------------------------------------------',
      `Request ID: ${reqItem.id}`,
      `Clinic Name: ${reqItem.clinicName}`,
      `Document: ${docName}`,
      `File: ${fileName}`,
      `Uploaded: ${doc.uploadedAt || reqItem.registrationDate || reqItem.submittedDate || ''}`,
      remark ? `Remark: ${remark}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([sampleContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.replace(/\.pdf$/i, '.txt');
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVerifyOrRejectDoc = (reqItem, doc, nextStatus) => {
    const key = `${reqItem.id}:${doc.id}`;
    const remark = docRemarks[key] ?? doc.remarks ?? '';
    setDocStatusOverrides((prev) => ({ ...prev, [key]: nextStatus }));
    if (typeof verifyRequestDocument === 'function') {
      verifyRequestDocument(reqItem.id, doc.id, nextStatus, remark, user?.name);
    }
    if (typeof pushToast === 'function') {
      pushToast(`${doc.name} marked as ${nextStatus}.`, nextStatus === 'Verified' ? 'success' : 'info');
    }
  };

  const canAcceptRequest = (status) =>
    status !== 'Approved' && hasPermission('clinics.approve');

  const canRejectRequest = (status) =>
    status !== 'Rejected' && hasPermission('clinics.reject');

  const columns = [
    {
      key: 'clinicId',
      label: 'Clinic ID',
      sortable: true,
      render: (r) => (
        <span className="font-mono text-[14px] font-semibold text-[#142B4A]">
          {r.clinicId || r.id}
        </span>
      ),
    },
    {
      key: 'clinicName',
      label: 'Clinic Name',
      sortable: true,
      render: (r) => (
        <div className="flex flex-col leading-[1.5]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedRequestId(r.id);
            }}
            className="text-[16px] font-semibold text-[#0B1930] hover:text-[#65B9E8] text-left cursor-pointer"
          >
            {r.clinicName}
          </button>
          {r.requestStatus === 'Rejected' && r.rejectionReason && (
            <span className="mt-0.5 text-[14px] text-[#C64B50] truncate max-w-[280px]">
              Reason: {r.rejectionReason}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'doctorName',
      label: 'Doctor / Owner Name',
      sortable: true,
      render: (r) => <span className="text-[16px] text-[#172B4D]">{r.doctorName}</span>,
    },
    {
      key: 'contact',
      label: 'Contact Number',
      render: (r) => <span className="text-[15px] text-[#172B4D]">{r.contact}</span>,
    },
    {
      key: 'email',
      label: 'Email Address',
      render: (r) => <span className="text-[15px] text-[#64748B]">{r.email}</span>,
    },
    {
      key: 'clinicType',
      label: 'Requested Plan',
      sortable: true,
      render: (r) => (
        <div className="flex flex-col">
          <span className="inline-flex w-fit items-center rounded-full bg-[#EAF6FC] px-2.5 py-0.5 text-xs font-bold text-[#142B4A]">
            {r.requestedPlanName || 'Free Trial'}
          </span>
          <span className="mt-0.5 text-[11px] text-[#64748B]">
            {Number(r.requestedPlanPrice || 0) === 0
              ? 'Free'
              : `₹${Number(r.requestedPlanPrice).toLocaleString('en-IN')}`}
            {r.paymentInfo?.referenceId ? ' · Paid' : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'city',
      label: 'City / Location',
      sortable: true,
      render: (r) => <span className="text-[15px] text-[#172B4D]">{r.city}</span>,
    },
    {
      key: 'registrationDate',
      label: 'Registration Date',
      sortable: true,
      render: (r) => <span className="text-[15px] text-[#172B4D]">{formatDate(r.registrationDate || r.submittedDate)}</span>,
    },
    {
      key: 'documentsStatus',
      label: 'Documents Status',
      sortable: true,
      render: (r) => <StatusBadge status={r.documentsStatus} />,
    },
    {
      key: 'requestStatus',
      label: 'Request Status',
      sortable: true,
      render: (r) => <StatusBadge status={r.requestStatus} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => {
        const isPendingNew = r.requestStatus !== 'Approved' && r.requestStatus !== 'Rejected';
        const isRejected = r.requestStatus === 'Rejected';
        return (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              title="Open clinic review"
              onClick={() => setSelectedRequestId(r.id)}
              className="h-9 w-9 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
            >
              <Eye className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Preview sample document"
              onClick={() => setPreviewTarget({ request: r, doc: buildRequestDocuments(r)[0] })}
              className="h-9 w-9 rounded-[8px] border border-[#E7ECF2] hover:bg-[#EAF6FC] text-[#142B4A] inline-flex items-center justify-center cursor-pointer"
            >
              <FileCheck2 className="h-4 w-4" />
            </button>
            {canAcceptRequest(r.requestStatus) && (
              <button
                type="button"
                title={isRejected ? 'Re-accept & move to All Clinics' : 'Accept & go to All Clinics'}
                onClick={() => setApproveTarget(r)}
                className="h-9 w-9 rounded-[8px] bg-[#EAF6FC] hover:bg-[#142B4A] text-[#142B4A] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {isRejected ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />}
              </button>
            )}
            {canRejectRequest(r.requestStatus) && (
              <button
                type="button"
                title="Reject & send mail"
                onClick={() => openRejectModal(r)}
                className="h-9 w-9 rounded-[8px] bg-[#FDEEEF] hover:bg-[#E56B70] text-[#E56B70] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <XCircle className="h-4 w-4" />
              </button>
            )}
            {isPendingNew && hasPermission('clinics.verifyDocs') && (
              <button
                type="button"
                title="Request additional documents"
                onClick={() => {
                  setDocsReqTarget(r);
                  setDocsReqNote('');
                }}
                className="h-9 w-9 rounded-[8px] bg-[#FEF7E6] hover:bg-[#F2B84B] text-[#B47E14] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <FilePlus2 className="h-4 w-4" />
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const selectedDocs = selectedRequest
    ? (loadedDocsByReq[selectedRequest.id] || buildRequestDocuments(selectedRequest))
    : [];
  const allDocsVerified =
    selectedDocs.length > 0 &&
    selectedDocs.every(
      (d) => (docStatusOverrides[`${selectedRequest?.id}:${d.id}`] || d.status) === 'Verified'
    );

  const previewReq = previewTarget?.request;
  const previewDocRaw = previewTarget?.doc;
  const previewDoc =
    previewReq && previewDocRaw && loadedDocsByReq[previewReq.id]
      ? loadedDocsByReq[previewReq.id].find((d) => d.id === previewDocRaw.id) || previewDocRaw
      : previewDocRaw;
  const previewStatus = previewReq?.requestStatus;

  return (
    <DashboardLayout
      title={selectedRequest ? selectedRequest.clinicName : 'Clinic Requests'}
      breadcrumbs={[
        { label: 'Clinic Management', to: '/clinics' },
        { label: 'Clinic Requests', to: '/clinics/requests' },
        ...(selectedRequest ? [{ label: selectedRequest.id }] : []),
      ]}
    >
      {selectedRequest ? (
        <div className="space-y-6">
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedRequestId(null)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#E7ECF2] bg-white text-[#142B4A] hover:bg-[#F8FAFC] cursor-pointer"
                title="Back to Clinic Requests"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <span className="rounded-full bg-[#EAF6FC] px-3 py-1 font-mono text-xs font-semibold text-[#65B9E8]">
                {selectedRequest.clinicId || selectedRequest.id}
              </span>
              <StatusBadge status={selectedRequest.requestStatus} />
              <StatusBadge
                status={`Docs: ${allDocsVerified ? 'Verified' : selectedRequest.documentsStatus}`}
              />
              <span className="text-xs text-[#8492A6]">
                Submitted on {formatDate(selectedRequest.registrationDate)} • {selectedRequest.city}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {canAcceptRequest(selectedRequest.requestStatus) && (
                <button
                  type="button"
                  onClick={() => handleAcceptAndGoToAllClinics(selectedRequest)}
                  className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#142B4A] px-4 text-sm font-semibold text-white hover:bg-[#0B1930] transition-colors cursor-pointer"
                >
                  {selectedRequest.requestStatus === 'Rejected' ? (
                    <>
                      <RotateCcw className="h-4 w-4" />
                      Re-Accept
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      Approve Clinic
                    </>
                  )}
                </button>
              )}

              {canRejectRequest(selectedRequest.requestStatus) && (
                <button
                  type="button"
                  onClick={() => openRejectModal(selectedRequest)}
                  className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#E56B70]/40 bg-white px-4 text-sm font-semibold text-[#C64B50] hover:bg-[#FDEEEF] transition-colors cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  Reject Clinic
                </button>
              )}

              <Button
                variant="primary"
                onClick={() =>
                  navigate(
                    selectedRequest.clinicId && selectedRequest.clinicId.startsWith('CLN-')
                      ? `/clinics/${selectedRequest.clinicId}`
                      : '/clinics'
                  )
                }
              >
                View Clinic Profile
              </Button>
            </div>
          </div>

          {selectedRequest.requestStatus === 'Rejected' && selectedRequest.rejectionReason && (
            <div className="rounded-[16px] border border-[#E56B70]/30 bg-[#FDEEEF] p-4 text-sm text-[#C64B50]">
              <strong>Rejection Reason:</strong> {selectedRequest.rejectionReason}
              {selectedRequest.rejectionEmailSentTo && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9E2A31]">
                  <CheckCircle2 className="h-4 w-4 text-[#24A47F]" />
                  Mail sent to <strong>{selectedRequest.rejectionEmailSentTo}</strong>
                </p>
              )}
            </div>
          )}

          {/* Clinic & Doctor Info Grid */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-[16px] border border-[#E7ECF2] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-[#E7ECF2] pb-3.5 mb-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#EAF6FC] text-[#142B4A]">
                  <Building2 className="h-4 w-4" />
                </div>
                <h3 className="text-[16px] font-semibold text-[#0B1930]">Clinic Information</h3>
              </div>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-3.5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[#8492A6]">Clinic Name</dt>
                  <dd className="mt-0.5 font-medium text-[#0B1930]">{selectedRequest.clinicName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Registration Number</dt>
                  <dd className="mt-0.5 font-mono text-[13px] font-medium text-[#172B4D]">
                    {selectedRequest.regNumber || selectedRequest.registrationNumber || 'MH-DEN-2026-8841'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Requested Plan</dt>
                  <dd className="mt-0.5 inline-flex items-center rounded-full bg-[#EAF6FC] px-2.5 py-0.5 text-xs font-bold text-[#142B4A]">
                    {selectedRequest.requestedPlanName || 'Free Trial'}
                    {Number(selectedRequest.requestedPlanPrice || 0) > 0
                      ? ` (₹${Number(selectedRequest.requestedPlanPrice).toLocaleString('en-IN')})`
                      : ' (Free)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Clinic Type</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D]">{selectedRequest.clinicType}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Number of Branches</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D]">{selectedRequest.branches || 1}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Contact Number</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D]">{selectedRequest.contact}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Email Address</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D] break-all">{selectedRequest.email}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#8492A6]">Clinic Address</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D]">
                    {selectedRequest.address || `${selectedRequest.city}, India`}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-[16px] border border-[#E7ECF2] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-[#E7ECF2] pb-3.5 mb-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#EAF6FC] text-[#142B4A]">
                  <Stethoscope className="h-4 w-4" />
                </div>
                <h3 className="text-[16px] font-semibold text-[#0B1930]">Doctor / Owner Information</h3>
              </div>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-3.5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[#8492A6]">Doctor Name</dt>
                  <dd className="mt-0.5 font-medium text-[#0B1930]">
                    {selectedRequest.doctorInfo?.name || selectedRequest.doctorName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">DCI Registration No.</dt>
                  <dd className="mt-0.5 font-mono text-[13px] font-medium text-[#172B4D]">
                    {selectedRequest.doctorInfo?.regNumber || selectedRequest.dciNumber || 'DCI-MH-34812'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Specialization</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D]">
                    {selectedRequest.doctorInfo?.specialization || 'Multi-Specialty Dentistry'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Qualification</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D]">
                    {selectedRequest.doctorInfo?.qualification || 'BDS, MDS'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Contact Number</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D]">
                    {selectedRequest.doctorInfo?.contact || selectedRequest.contact}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8492A6]">Email</dt>
                  <dd className="mt-0.5 font-medium text-[#172B4D] break-all">
                    {selectedRequest.doctorInfo?.email || selectedRequest.email}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Documents Verification */}
          <div className="rounded-[16px] border border-[#E7ECF2] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7ECF2] pb-3.5 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#EAF6FC] text-[#142B4A]">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold text-[#0B1930]">Documents Verification</h3>
                  <p className="text-xs text-[#8492A6]">
                    Preview, download, verify, or reject individual uploaded certificates.
                  </p>
                </div>
              </div>
              <StatusBadge status={allDocsVerified ? 'Verified' : selectedRequest.documentsStatus} />
            </div>

            <div className="space-y-4">
              {selectedDocs.map((doc) => {
                const key = `${selectedRequest.id}:${doc.id}`;
                const currentDocStatus = docStatusOverrides[key] || doc.status;
                const remarkVal = docRemarks[key] !== undefined ? docRemarks[key] : doc.remarks || '';
                return (
                  <div
                    key={doc.id}
                    className="rounded-[14px] border border-[#E7ECF2] bg-[#F7F9FC]/60 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1 flex items-start gap-3">
                      {doc.dataUrl && doc.dataUrl.startsWith('data:image/') && (
                        <button
                          type="button"
                          onClick={() => setPreviewTarget({ request: selectedRequest, doc })}
                          className="shrink-0 overflow-hidden rounded-[10px] border border-[#CBD5E1] bg-white hover:ring-2 hover:ring-[#65B9E8] cursor-pointer"
                          title="Click to enlarge image"
                        >
                          <img
                            src={doc.dataUrl}
                            alt={doc.name}
                            className="h-16 w-16 object-cover"
                          />
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[#0B1930]">{doc.name}</p>
                          <StatusBadge status={currentDocStatus} />
                          {doc.dataUrl && (
                            <span className="rounded-full bg-[#E9F7F2] px-2 py-0.5 text-[10px] font-semibold text-[#24A47F]">
                              Attached
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#8492A6]">
                          {doc.fileName} • Uploaded {formatDate(doc.uploadedAt)}
                        </p>
                        <input
                          type="text"
                          placeholder="Add verification remark..."
                          value={remarkVal}
                          onChange={(e) => setDocRemarks((prev) => ({ ...prev, [key]: e.target.value }))}
                          disabled={!hasPermission('clinics.verifyDocs')}
                          className="mt-2.5 h-9 w-full max-w-md rounded-[9px] border border-[#E7ECF2] bg-white px-3 text-xs text-[#172B4D] focus:border-[#65B9E8] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Eye}
                        onClick={() => setPreviewTarget({ request: selectedRequest, doc })}
                      >
                        Preview
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Download}
                        onClick={() => handleDownloadDoc(selectedRequest, doc)}
                      >
                        Download
                      </Button>
                      {hasPermission('clinics.verifyDocs') && (
                        <>
                          <Button
                            variant="success"
                            size="sm"
                            icon={CheckCircle2}
                            onClick={() => handleVerifyOrRejectDoc(selectedRequest, doc, 'Verified')}
                          >
                            Verify
                          </Button>
                          <Button
                            variant="dangerOutline"
                            size="sm"
                            icon={XCircle}
                            onClick={() => handleVerifyOrRejectDoc(selectedRequest, doc, 'Rejected')}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Request Audit History */}
          <div className="rounded-[16px] border border-[#E7ECF2] bg-white p-5 sm:p-6">
            <h3 className="text-[16px] font-semibold text-[#0B1930] mb-4">Request Audit History</h3>
            <div className="space-y-3">
              {(selectedRequest.history || FALLBACK_NEW_REQUEST.history).map((h, i) => (
                <div key={i} className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-[#65B9E8] shrink-0" />
                  <div>
                    <p className="font-medium text-[#172B4D]">{h.action}</p>
                    <p className="text-xs text-[#8492A6]">
                      {h.date} • By {h.by}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { key: '', label: 'All Requests', count: counts.total },
              { key: 'New', label: 'New Requests', count: counts.newCount },
              { key: 'Approved', label: 'Approved', count: counts.approvedCount },
              { key: 'Rejected', label: 'Rejected', count: counts.rejectedCount },
            ].map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`rounded-[18px] border p-5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#142B4A] bg-[#142B4A] text-white shadow-[0_8px_24px_rgba(20,43,74,0.18)]'
                      : 'border-[#E7ECF2] bg-white text-[#0B1930] hover:border-[#65B9E8]'
                  }`}
                >
                  <p className={`text-[14px] ${active ? 'text-[#CBE6F6]' : 'text-[#64748B]'}`}>
                    {tab.label}
                  </p>
                  <p className="mt-1 text-[28px] font-bold leading-[1.2]">{tab.count}</p>
                </button>
              );
            })}
          </div>

          <DataTable
            data={filteredRequests}
            columns={columns}
            showSerialNumber
            searchPlaceholder="Search clinic name, ID, doctor, phone..."
            searchKeys={['id', 'clinicId', 'clinicName', 'doctorName', 'contact', 'email']}
            onExport={handleExport}
            onRowClick={(r) => setSelectedRequestId(r.id)}
            filtersSlot={
              <>
                <FilterDropdown
                  label="Status"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={['New', 'Pending', 'Under Review', 'Documents Required', 'Approved', 'Rejected']}
                />
                <FilterDropdown
                  label="Docs"
                  value={docStatusFilter}
                  onChange={setDocStatusFilter}
                  options={['Verified', 'Pending', 'Rejected']}
                />
                <FilterDropdown
                  label="City"
                  value={cityFilter}
                  onChange={setCityFilter}
                  options={cities}
                />
                <input
                  type="date"
                  aria-label="Filter by registration date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="h-10 bg-white border border-[#E7ECF2] rounded-[10px] px-3 text-[14px] text-[#172B4D] focus:outline-none focus:border-[#65B9E8]"
                />
                {periodFilter !== 'all' && (
                  <span className="inline-flex items-center gap-1.5 h-10 px-3 rounded-[10px] bg-[#EAF6FC] text-[#142B4A] text-[13px] font-semibold">
                    Period: {periodFilter === 'yearly' ? 'Yearly' : 'Monthly'}
                    <button
                      type="button"
                      onClick={() => setPeriodFilter('all')}
                      className="text-[#64748B] hover:text-[#0B1930] cursor-pointer"
                      aria-label="Clear period filter"
                    >
                      ×
                    </button>
                  </span>
                )}
                {(statusFilter || docStatusFilter || cityFilter || dateFilter || periodFilter !== 'all') && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setStatusFilter('');
                      setDocStatusFilter('');
                      setCityFilter('');
                      setDateFilter('');
                      setPeriodFilter('all');
                    }}
                  >
                    Reset
                  </Button>
                )}
              </>
            }
          />
        </div>
      )}

      {/* Document Preview Modal */}
      <Modal
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        title={previewDoc?.name || 'Document Preview'}
        subtitle={previewDoc?.fileName || previewReq?.clinicName}
        size="lg"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <Button
              variant="outline"
              icon={Download}
              onClick={() => handleDownloadDoc(previewReq, previewDoc)}
            >
              Download Copy
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setPreviewTarget(null)}>
                Close
              </Button>
              {previewReq && canRejectRequest(previewStatus) && (
                <button
                  type="button"
                  onClick={() => {
                    const current = previewReq;
                    setPreviewTarget(null);
                    openRejectModal(current);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#E56B70] px-4 text-sm font-semibold text-white hover:bg-[#C94C52] cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  Reject
                </button>
              )}
              {previewReq && canAcceptRequest(previewStatus) && (
                <button
                  type="button"
                  onClick={() => handleAcceptAndGoToAllClinics(previewReq)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#142B4A] px-4 text-sm font-semibold text-white hover:bg-[#0B1930] cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  {previewStatus === 'Rejected' ? 'Re-Accept & Go to All Clinics' : 'Accept & Go to All Clinics'}
                </button>
              )}
            </div>
          </div>
        }
      >
        {previewReq && (
          previewDoc?.dataUrl && previewDoc.dataUrl.startsWith('data:image/') ? (
            <div className="rounded-[12px] border border-[#E7ECF2] bg-[#0B1930]/5 p-3 flex flex-col items-center">
              <img
                src={previewDoc.dataUrl}
                alt={previewDoc.name || 'Uploaded document'}
                className="max-h-[65vh] w-auto rounded-[10px] object-contain shadow-sm"
              />
              <div className="mt-3 inline-flex items-center gap-2">
                <StatusBadge
                  status={
                    docStatusOverrides[`${previewReq.id}:${previewDoc?.id}`] ||
                    previewDoc?.status ||
                    'Pending'
                  }
                />
              </div>
            </div>
          ) : previewDoc?.dataUrl && previewDoc.dataUrl.startsWith('data:application/pdf') ? (
            <div className="rounded-[12px] border border-[#E7ECF2] bg-white overflow-hidden">
              <iframe
                title={previewDoc.name || 'PDF Preview'}
                src={previewDoc.dataUrl}
                className="h-[65vh] w-full"
              />
            </div>
          ) : (
            <div className="rounded-[12px] border border-dashed border-[#CBD5E1] bg-[#F7F9FC] p-8 text-center">
              <FileText className="h-12 w-12 text-[#65B9E8] mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#0B1930]">No File Uploaded Yet</p>
              <p className="mt-1 max-w-sm mx-auto text-xs text-[#8492A6]">
                The clinic has not attached an image or PDF scan for{' '}
                <strong>{previewDoc?.name}</strong> yet.
              </p>
              <div className="mt-4 inline-flex items-center gap-2">
                <StatusBadge
                  status={
                    docStatusOverrides[`${previewReq.id}:${previewDoc?.id}`] ||
                    previewDoc?.status ||
                    'Pending'
                  }
                />
              </div>
            </div>
          )
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        onConfirm={() => handleAcceptAndGoToAllClinics(approveTarget)}
        title="Approve Clinic Request?"
        message={`Approve "${approveTarget?.clinicName}" and move it to All Clinics?`}
        confirmLabel="Approve & Continue"
        variant="success"
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Clinic Request"
        subtitle={rejectTarget?.email}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmReject}>
              Reject &amp; Send Mail
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-[#475569]">Reason</label>
          <select
            value={rejectReasonOption}
            onChange={(e) => setRejectReasonOption(e.target.value)}
            className="h-10 w-full rounded-[10px] border border-[#E7ECF2] px-3 text-sm text-[#0B1930]"
          >
            {REJECT_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {reason}
              </option>
            ))}
          </select>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Optional extra note for the clinic..."
            className="w-full rounded-[10px] border border-[#E7ECF2] p-3 text-sm focus:border-[#65B9E8] focus:outline-none"
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(docsReqTarget)}
        onClose={() => setDocsReqTarget(null)}
        title="Request Additional Documents"
        subtitle={docsReqTarget?.clinicName}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDocsReqTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!docsReqNote.trim()}
              onClick={() => {
                if (typeof updateRequestStatus === 'function') {
                  updateRequestStatus(
                    docsReqTarget.id,
                    'Documents Required',
                    docsReqNote.trim(),
                    user?.name
                  );
                }
                setDocsReqTarget(null);
              }}
            >
              Send Request
            </Button>
          </>
        }
      >
        <textarea
          rows={4}
          value={docsReqNote}
          onChange={(e) => setDocsReqNote(e.target.value)}
          placeholder="Specify missing documents..."
          className="w-full rounded-[10px] border border-[#E7ECF2] p-3 text-sm focus:border-[#65B9E8] focus:outline-none"
        />
      </Modal>
    </DashboardLayout>
  );
}
