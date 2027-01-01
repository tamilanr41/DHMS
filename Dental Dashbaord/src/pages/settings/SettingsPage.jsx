import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Lock,
  Bell,
  LogOut,
  Save,
  ShieldCheck,
  FileText,
  Upload,
  X,
  PenTool,
  ChevronDown,
  Plus,
  Building2,
  Trash2,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import sadIllustration from '../../assets/Sad pdf.svg';
import { useApp } from '../../context/AppContext';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Avatar,
  Badge,
  Tabs,
} from '../../components/ui';
import { formatDate } from '../../utils/formatters';

const RX_SETTINGS_STORAGE_KEY = 'dentaflow_rx_settings_v1';
const DOCTOR_PHOTO_STORAGE_KEY = 'dentaflow_doctor_photos_v1';
const ADD_BRANCH_DRAFT_KEY = 'dentaflow_add_branch_draft_v1';
const DELETED_PROFILES_STORAGE_KEY = 'dentaflow_deleted_dental_profiles_v1';
const PENDING_DELETIONS_STORAGE_KEY = 'dentaflow_pending_deletions_v1';
const GRACE_PERIOD_DAYS = 15;

const DELETE_NOTE_TEXT =
  'Since your account is deleted, after 15 days, your account will be deleted. If you want to use your account again, come and log in';

const COLOR_SWATCHES = ['#142B4A', '#0F766E', '#1D4ED8', '#4338CA', '#0B1930'];

const DELETE_REASONS = [
  'No longer using this dental clinic platform',
  'Missing features or workflow I need',
  'Pricing / subscription is too high',
  'Switching to another software',
  'Technical issues or bugs',
  'Privacy or data security concerns',
];

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function clearAddBranchDraft() {
  try {
    localStorage.removeItem(ADD_BRANCH_DRAFT_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

function readImageFile(file, onLoad) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onLoad(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

function toBranchLabel(branch) {
  if (!branch) return '';
  if (typeof branch === 'string') return branch.trim();
  if (typeof branch === 'object') {
    return String(branch.name || branch.branchName || branch.label || '').trim();
  }
  return String(branch).trim();
}

function getAccountDeletionKey(user, clinic) {
  const email = String(user?.email || '').trim().toLowerCase();
  const clinicId = String(clinic?.id || user?.clinicId || '').trim().toLowerCase();
  const userId = String(user?.id || '').trim().toLowerCase();
  return email || `${clinicId}:${userId}` || 'default_account';
}

export function SettingsPage() {
  const {
    currentUser,
    currentClinic,
    updateStaffMember,
    updateClinic,
    pushToast,
    logout,
    can,
  } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState('profile');
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const branchBtnRef = useRef(null);
  const branchMenuRef = useRef(null);

  // Delete Dental Profile + 15-day grace period states
  const [deleteStepOpen, setDeleteStepOpen] = useState(false);
  const [deleteConfirmPopupOpen, setDeleteConfirmPopupOpen] = useState(false);
  const [selectedReasons, setSelectedReasons] = useState([]);
  const [customReason, setCustomReason] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  // Re-login within 15 days -> Cancel Delete popup
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const [cancelDeletePopupOpen, setCancelDeletePopupOpen] = useState(false);
  const [welcomeBackPopupOpen, setWelcomeBackPopupOpen] = useState(false);

  const [doctorPhotos, setDoctorPhotos] = useState(() =>
    readJsonStorage(DOCTOR_PHOTO_STORAGE_KEY, {})
  );

  const [profile, setProfile] = useState({
    firstName: currentUser?.firstName || '',
    lastName: currentUser?.lastName || '',
    staffId: currentUser?.staffId || '',
    clinicId: currentUser?.clinicId || currentClinic?.id || '',
    hospitalName: currentUser?.hospitalName || currentClinic?.name || '',
    assignedBranch: toBranchLabel(currentUser?.assignedBranch),
    qualification: currentUser?.qualification || '',
    doctorType: currentUser?.doctorType || 'Consulting Doctor',
    phone: currentUser?.phone || '',
    email: currentUser?.email || '',
    gender: currentUser?.gender || 'Male',
    joinedDate: currentUser?.joinedDate || '',
    photoUrl: currentUser?.photoUrl || '',
  });

  const savedRx = readJsonStorage(RX_SETTINGS_STORAGE_KEY, {});
  const [rxSettings, setRxSettings] = useState({
    clinicName: savedRx.clinicName || currentClinic?.name || '',
    tagline: savedRx.tagline || currentClinic?.tagline || '',
    address: savedRx.address || currentClinic?.address || '',
    phone: savedRx.phone || currentClinic?.phone || currentUser?.phone || '',
    email: savedRx.email || currentClinic?.email || currentUser?.email || '',
    accentColor: savedRx.accentColor || '#142B4A',
    logoUrl: savedRx.logoUrl || '',
    signatureUrl: savedRx.signatureUrl || '',
    defaultNotes: savedRx.defaultNotes || '',
  });

  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [pwdErr, setPwdErr] = useState('');

  const [prefs, setPrefs] = useState(
    currentUser?.notificationPrefs || {
      appointments: true,
      cancellations: true,
      payments: true,
      inventoryAlerts: true,
      approvals: true,
      emailDigest: false,
    }
  );

  const roleKey = String(currentUser?.role || '').toLowerCase();
  const isClinicOwner = Boolean(
    currentUser &&
      (roleKey === 'owner' ||
        roleKey === 'clinic_owner' ||
        roleKey === 'clinicowner' ||
        currentUser.isClinicAdmin)
  );

  useEffect(() => {
    if (!currentUser) return;
    const storedPhoto = doctorPhotos[currentUser.id] || currentUser.photoUrl || '';
    setProfile({
      firstName: currentUser.firstName || '',
      lastName: currentUser.lastName || '',
      staffId: currentUser.staffId || '',
      clinicId: currentUser.clinicId || currentClinic?.id || '',
      hospitalName: currentUser.hospitalName || currentClinic?.name || '',
      assignedBranch: toBranchLabel(currentUser.assignedBranch),
      qualification: currentUser.qualification || '',
      doctorType: currentUser.doctorType || 'Consulting Doctor',
      phone: currentUser.phone || '',
      email: currentUser.email || '',
      gender: currentUser.gender || 'Male',
      joinedDate: currentUser.joinedDate || '',
      photoUrl: storedPhoto,
    });
    if (currentUser.notificationPrefs) setPrefs(currentUser.notificationPrefs);
  }, [currentUser, currentClinic, doctorPhotos]);

  // Check if user logged back in during the 15-day grace window
  useEffect(() => {
    if (!currentUser) return;
    const key = getAccountDeletionKey(currentUser, currentClinic);
    const pendingMap = readJsonStorage(PENDING_DELETIONS_STORAGE_KEY, {});
    const record = pendingMap[key];
    if (!record || record.status !== 'pending_deletion') return;

    const scheduledMs = new Date(record.scheduledDeletionAt).getTime();
    const nowMs = Date.now();
    if (Number.isFinite(scheduledMs) && nowMs < scheduledMs) {
      setPendingDeletion(record);
      setCancelDeletePopupOpen(true);
    }
  }, [currentUser, currentClinic]);

  useEffect(() => {
    if (!isClinicOwner) {
      setBranchMenuOpen(false);
    }
  }, [isClinicOwner]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      const clickedBtn = branchBtnRef.current?.contains(e.target);
      const clickedMenu = branchMenuRef.current?.contains(e.target);
      if (!clickedBtn && !clickedMenu) {
        setBranchMenuOpen(false);
      }
    };
    const handleScrollOrResize = () => setBranchMenuOpen(false);
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, []);

  if (!currentUser) return null;

  const isDoctor = currentUser.role === 'doctor';
  const isReceptionist = String(currentUser.role || '').toLowerCase() === 'receptionist';
  const canEdit = !isReceptionist && (typeof can === 'function' ? can('settings', 'edit') : true);
  const activeAvatarPhoto = profile.photoUrl || doctorPhotos[currentUser.id] || '';

  const currentBranch =
    toBranchLabel(profile.assignedBranch) ||
    toBranchLabel(currentUser.assignedBranch) ||
    toBranchLabel(currentClinic?.branches?.[0]) ||
    'Current Branch';

  const daysRemaining = pendingDeletion?.scheduledDeletionAt
    ? Math.max(
        0,
        Math.ceil(
          (new Date(pendingDeletion.scheduledDeletionAt).getTime() - Date.now()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  const toggleBranchMenu = () => {
    if (!isClinicOwner) return;
    if (branchMenuOpen) {
      setBranchMenuOpen(false);
      return;
    }
    const rect = branchBtnRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 256;
      const left = Math.max(
        12,
        Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth)
      );
      setMenuPos({ top: rect.bottom + 8, left });
    }
    setBranchMenuOpen(true);
  };

  const handleAddMoreBranch = () => {
    if (!isClinicOwner) return;
    setBranchMenuOpen(false);

    const nameParts = String(currentUser.name || '')
      .replace(/^Dr\.\s*/i, '')
      .trim()
      .split(/\s+/);

    const doctorContext = {
      staffId: currentUser.staffId || profile.staffId || '',
      clinicId: profile.clinicId || currentClinic?.id || '',
      hospitalName: profile.hospitalName || currentClinic?.name || '',
      currentBranch,
      authorizedBranches: [currentBranch],
      firstName: profile.firstName || nameParts[0] || '',
      lastName: profile.lastName || nameParts.slice(1).join(' ') || '',
      qualification: profile.qualification || '',
      phone: profile.phone || currentUser.phone || '',
      email: profile.email || currentUser.email || '',
      gender: profile.gender || currentUser.gender || 'Male',
    };

    const payload = {
      step: 2,
      addBranchMode: true,
      role: 'owner',
      doctorContext,
    };

    writeJsonStorage(ADD_BRANCH_DRAFT_KEY, payload);
    navigate('/signup', { replace: true, state: payload });
  };

  const toggleDeleteReason = (reason) => {
    setDeleteError('');
    setSelectedReasons((prev) =>
      prev.includes(reason) ? prev.filter((item) => item !== reason) : [...prev, reason]
    );
  };

  const handleOpenDeleteConfirmPopup = (e) => {
    e.preventDefault();
    setDeleteError('');

    const trimmedCustom = customReason.trim();
    if (selectedReasons.length === 0 && !trimmedCustom) {
      setDeleteError('Please select at least one reason or enter your feedback.');
      return;
    }

    if (confirmText.trim().toUpperCase() !== 'PASSWORD' && confirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Type DELETE or PASSWORD to confirm dental profile deletion.');
      return;
    }

    setDeleteConfirmPopupOpen(true);
  };

  const handleScheduleAccountDeletion = () => {
    setIsDeleting(true);

    const key = getAccountDeletionKey(currentUser, currentClinic);
    const requestedAt = new Date();
    const scheduledDeletionAt = new Date(
      requestedAt.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000
    );

    const deletionRecord = {
      key,
      userId: currentUser.id,
      clinicId: currentClinic?.id || profile.clinicId || '',
      email: currentUser.email || '',
      hospitalName: profile.hospitalName || currentClinic?.name || '',
      reasons: selectedReasons,
      feedback: customReason.trim(),
      status: 'pending_deletion',
      requestedAt: requestedAt.toISOString(),
      scheduledDeletionAt: scheduledDeletionAt.toISOString(),
      snapshot: {
        profile,
        rxSettings,
        prefs,
      },
    };

    const pendingMap = readJsonStorage(PENDING_DELETIONS_STORAGE_KEY, {});
    pendingMap[key] = deletionRecord;
    writeJsonStorage(PENDING_DELETIONS_STORAGE_KEY, pendingMap);

    const deletedHistory = readJsonStorage(DELETED_PROFILES_STORAGE_KEY, []);
    deletedHistory.push(deletionRecord);
    writeJsonStorage(DELETED_PROFILES_STORAGE_KEY, deletedHistory);

    // Keep account & clinic data stored in local DB/storage for the 15-day window
    updateStaffMember?.(currentUser.id, {
      deletionStatus: 'pending_deletion',
      scheduledDeletionAt: scheduledDeletionAt.toISOString(),
    });

    clearAddBranchDraft();
    setDeleteConfirmPopupOpen(false);
    pushToast?.('Account scheduled for deletion after 15 days.', 'success');
    logout?.();
    navigate('/login', { replace: true });
  };

  const handleCancelScheduledDeletion = () => {
    if (!pendingDeletion) return;
    const key = pendingDeletion.key || getAccountDeletionKey(currentUser, currentClinic);
    const pendingMap = readJsonStorage(PENDING_DELETIONS_STORAGE_KEY, {});
    delete pendingMap[key];
    writeJsonStorage(PENDING_DELETIONS_STORAGE_KEY, pendingMap);

    updateStaffMember?.(currentUser.id, {
      deletionStatus: 'active',
      scheduledDeletionAt: null,
    });

    setPendingDeletion(null);
    setCancelDeletePopupOpen(false);
    setWelcomeBackPopupOpen(true);
  };

  const handleDoctorPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    readImageFile(file, (dataUrl) => {
      setProfile((prev) => ({ ...prev, photoUrl: dataUrl }));
      const nextPhotos = { ...doctorPhotos, [currentUser.id]: dataUrl };
      setDoctorPhotos(nextPhotos);
      writeJsonStorage(DOCTOR_PHOTO_STORAGE_KEY, nextPhotos);
    });
  };

  const handleRemoveDoctorPhoto = () => {
    setProfile((prev) => ({ ...prev, photoUrl: '' }));
    const nextPhotos = { ...doctorPhotos };
    delete nextPhotos[currentUser.id];
    setDoctorPhotos(nextPhotos);
    writeJsonStorage(DOCTOR_PHOTO_STORAGE_KEY, nextPhotos);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const fullName = `${profile.firstName} ${profile.lastName}`.trim() || currentUser.name;
    updateStaffMember(currentUser.id, { ...profile, name: fullName });

    if (typeof updateClinic === 'function') {
      updateClinic({
        name: profile.hospitalName,
        phone: profile.phone,
        address: rxSettings.address || currentClinic?.address,
      });
    }

    const syncedRx = {
      ...rxSettings,
      clinicName: profile.hospitalName || rxSettings.clinicName,
      phone: profile.phone || rxSettings.phone,
      email: profile.email || rxSettings.email,
    };
    setRxSettings(syncedRx);
    writeJsonStorage(RX_SETTINGS_STORAGE_KEY, syncedRx);
    window.dispatchEvent(new CustomEvent('dentaflow:rx-settings-updated', { detail: syncedRx }));
    pushToast?.('Profile & clinic details saved.', 'success');
  };

  const handleSavePrescriptionSettings = (e) => {
    e.preventDefault();
    writeJsonStorage(RX_SETTINGS_STORAGE_KEY, rxSettings);
    window.dispatchEvent(new CustomEvent('dentaflow:rx-settings-updated', { detail: rxSettings }));

    if (typeof updateClinic === 'function') {
      updateClinic({
        name: rxSettings.clinicName,
        tagline: rxSettings.tagline,
        address: rxSettings.address,
        phone: rxSettings.phone,
        email: rxSettings.email,
      });
    }

    if (rxSettings.signatureUrl) {
      updateStaffMember(currentUser.id, { signatureUrl: rxSettings.signatureUrl });
    }

    pushToast?.('Prescription settings synced with clinic & prescriptions.', 'success');
  };

  const handlePasswordChange = (e) => {
    e.preventDefault();
    setPwdErr('');
    if (pwd.current !== currentUser.password) {
      setPwdErr('Current password is incorrect.');
      return;
    }
    if (pwd.next.length < 6) {
      setPwdErr('New password must be at least 6 characters.');
      return;
    }
    if (pwd.next !== pwd.confirm) {
      setPwdErr('New passwords do not match.');
      return;
    }
    updateStaffMember(currentUser.id, { password: pwd.next });
    setPwd({ current: '', next: '', confirm: '' });
    pushToast?.('Password updated successfully.', 'success');
  };

  const handleSavePrefs = () => {
    updateStaffMember(currentUser.id, { notificationPrefs: prefs });
    pushToast?.('Notification preferences saved.', 'success');
  };

  if (deleteStepOpen) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 py-2">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setDeleteStepOpen(false);
              setDeleteConfirmPopupOpen(false);
              setDeleteError('');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1930] hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Settings
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            15-Day Grace Period
          </span>
        </div>

        <form
          onSubmit={handleOpenDeleteConfirmPopup}
          className="card-surface grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-12 items-center"
        >
          <div className="space-y-6 lg:col-span-7">
            <div className="space-y-2">
              <h1 className="flex flex-wrap items-baseline gap-2.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B1930]">
                <span>Why do you want to delete your account?😢</span>
                <span
                  className="inline-block translate-y-[2px] text-3xl sm:text-4xl leading-none shrink-0"
                  aria-hidden="true"
                >
                 
                </span>
              </h1>
              <p className="text-sm text-[#5B6B82]">
                We&apos;re sorry to see{' '}
                <span className="font-semibold text-[#0B1930]">
                  {profile.hospitalName || currentClinic?.name || currentUser.name}
                </span>{' '}
                go. Tell us what made you decide so we can improve.
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#5B6B82]">
                Select reasons
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {DELETE_REASONS.map((reason) => {
                  const active = selectedReasons.includes(reason);
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => toggleDeleteReason(reason)}
                      className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'border-[#142B4A] bg-[#EEF4FF] text-[#142B4A]'
                          : 'border-[#E7ECF2] bg-white text-[#0B1930] hover:bg-slate-50'
                      }`}
                    >
                      {reason}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5B6B82]">
                Additional feedback
              </label>
              <textarea
                rows={3}
                value={customReason}
                onChange={(e) => {
                  setCustomReason(e.target.value);
                  setDeleteError('');
                }}
                placeholder="Type your reason or suggestions for our team..."
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B1930] focus:border-[#142B4A] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
              <label className="block text-xs font-semibold text-rose-900">
                Type your <span className="font-bold">Account Password</span> to continue
              </label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => {
                  setConfirmText(e.target.value);
                  setDeleteError('');
                }}
                placeholder="Password"
                className="w-full rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-sm font-semibold tracking-wider text-[#0B1930] focus:border-rose-600 focus:outline-none"
              />
              <label className="block text-xs font-semibold text-rose-900">
               
               <span className="font-bold">Note: Since your account is deleted, after 15 days, your account will be deleted. If you want to use your account again, come and log in</span>
              </label>
              
            </div>

            {deleteError && (
              <p className="text-xs font-semibold text-rose-600">{deleteError}</p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDeleteStepOpen(false);
                  setDeleteConfirmPopupOpen(false);
                  setDeleteError('');
                }}
              >
                Keep My Account
              </Button>
              <button
                type="submit"
                disabled={isDeleting}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-600 bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="h-4 w-4 text-white" />
                Confirm delete account
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E7ECF2] bg-[#F7F9FC] p-6 lg:col-span-5">
            <img
              src={sadIllustration}
              alt="Sad illustration"
              className="max-h-80 w-full object-contain"
            />
            <p className="mt-3 text-center text-xs text-[#5B6B82]">
              Your account data remains safely stored for 15 days before permanent deletion.
            </p>
          </div>
        </form>

        {/* Confirm Delete Popup with Red Note */}
        {deleteConfirmPopupOpen && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-2xl border border-[#E7ECF2] bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#0B1930]">Confirm Account Deletion</h3>
                  <p className="text-xs text-[#5B6B82]">15-day recovery window applies</p>
                </div>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-sm leading-relaxed">
                <span className="font-bold text-rose-700">Note: </span>
                <span className="font-semibold text-rose-700">{DELETE_NOTE_TEXT}</span>
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmPopupOpen(false)}
                  className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0B1930] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleScheduleAccountDeletion}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 text-white" />
                  {isDeleting ? 'Scheduling...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Profile & Settings"
        subtitle="Manage your profile, doctor photo, clinic contact details, and prescription branding."
      />

      <div className="card-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {activeAvatarPhoto ? (
            <img
              src={activeAvatarPhoto}
              alt={currentUser.name}
              className="h-16 w-16 rounded-2xl border border-[#E7ECF2] object-cover bg-white"
            />
          ) : (
            <Avatar name={currentUser.name} color={currentUser.avatarColor || '#142B4A'} size="xl" />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-[#0B1930]">{currentUser.name}</h2>
              <Badge variant="info">{profile.staffId || currentUser.staffId}</Badge>
              {isClinicOwner && <Badge variant="navy">Clinic Admin</Badge>}
              {pendingDeletion && (
                <Badge variant="warning">Deletion in {daysRemaining}d</Badge>
              )}
            </div>
            <p className="text-sm text-[#5B6B82] capitalize">
              {currentUser.role} · {profile.hospitalName || currentUser.hospitalName} (
              {profile.clinicId || currentUser.clinicId})
            </p>
            <p className="text-xs text-[#8492A6]">
              Branch: {currentBranch} · {rxSettings.phone || profile.phone} · Joined{' '}
              {formatDate(currentUser.joinedDate)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isClinicOwner && (
            <button
              ref={branchBtnRef}
              type="button"
              onClick={toggleBranchMenu}
              className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1930] hover:bg-slate-50 cursor-pointer"
            >
              <Building2 className="h-4 w-4 text-[#142B4A]" />
              <span>{currentBranch}</span>
              <ChevronDown className="h-4 w-4 text-slate-500" />
            </button>
          )}

          {isClinicOwner && branchMenuOpen && (
            <div
              ref={branchMenuRef}
              style={{ top: menuPos.top, left: menuPos.left, width: 256 }}
              className="fixed z-[9999] rounded-xl border border-[#E7ECF2] bg-white p-1.5 shadow-xl"
            >
              <div className="flex w-full items-center justify-between rounded-lg bg-[#EEF4FF] px-3 py-2 text-left text-xs font-semibold text-[#142B4A]">
                <span className="truncate">{currentBranch}</span>
                <span className="ml-2 shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-600">
                  Current
                </span>
              </div>

              <div className="my-1 border-t border-[#E7ECF2]" />
              <button
                type="button"
                onClick={handleAddMoreBranch}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add more branch
              </button>
            </div>
          )}

          {!isReceptionist && (
            <button
              type="button"
              onClick={() => {
                setDeleteError('');
                setConfirmText('');
                setDeleteConfirmPopupOpen(false);
                setDeleteStepOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-600 bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              <Trash2 className="h-4 w-4 text-white" />
              Delete dental profile
            </button>
          )}

          <Button
            variant="dangerSoft"
            size="sm"
            onClick={() => {
              clearAddBranchDraft();
              logout();
              navigate('/login', { replace: true });
            }}
          >
            <LogOut className="h-4 w-4" /> Logout
          </Button>
        </div>
      </div>

      <Tabs
        active={isReceptionist && tab !== 'security' && tab !== 'account' ? 'security' : tab}
        onChange={setTab}
        tabs={
          isReceptionist
            ? [
                { key: 'security', label: 'Change Password', icon: Lock },
                { key: 'account', label: 'Account Info', icon: ShieldCheck },
              ]
            : [
                { key: 'profile', label: 'Edit Profile & Clinic', icon: User },
                { key: 'prescription', label: 'Prescription Setup', icon: FileText },
                { key: 'security', label: 'Change Password', icon: Lock },
                { key: 'notifications', label: 'Notifications', icon: Bell },
                { key: 'account', label: 'Account Info', icon: ShieldCheck },
              ]
        }
      />

      {!isReceptionist && tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="card-surface p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#E7ECF2] bg-[#F7F9FC] p-4">
            <div className="h-20 w-20 rounded-2xl border border-[#E7ECF2] bg-white overflow-hidden flex items-center justify-center shrink-0">
              {activeAvatarPhoto ? (
                <img
                  src={activeAvatarPhoto}
                  alt="Doctor Photo"
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-7 w-7 text-slate-400" />
              )}
            </div>
            <div className="space-y-2">
              <p className="text-sm font-bold text-[#0B1930]">Doctor / Staff Photo</p>
              <p className="text-xs text-[#5B6B82]">
                Upload a clear profile picture for your dashboard and clinic records.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1930] hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  {activeAvatarPhoto ? 'Change Photo' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!canEdit}
                    onChange={handleDoctorPhotoUpload}
                    className="hidden"
                  />
                </label>
                {activeAvatarPhoto && canEdit && (
                  <button
                    type="button"
                    onClick={handleRemoveDoctorPhoto}
                    className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" /> Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="First Name"
              disabled={!canEdit}
              value={profile.firstName}
              onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
            />
            <Input
              label="Last Name"
              disabled={!canEdit}
              value={profile.lastName}
              onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
            />
            <Input
              label={isDoctor ? 'Doctor ID' : 'Staff ID'}
              disabled={!canEdit}
              value={profile.staffId}
              onChange={(e) => setProfile({ ...profile, staffId: e.target.value })}
            />
            <Input
              label="Clinic ID"
              disabled={!canEdit}
              value={profile.clinicId}
              onChange={(e) => setProfile({ ...profile, clinicId: e.target.value })}
            />
            <Input
              label="Hospital / Clinic Name"
              disabled={!canEdit}
              value={profile.hospitalName}
              onChange={(e) => setProfile({ ...profile, hospitalName: e.target.value })}
            />
            <Input
              label="Assigned Branch"
              disabled={!canEdit}
              value={profile.assignedBranch}
              onChange={(e) => setProfile({ ...profile, assignedBranch: e.target.value })}
            />
            {isDoctor && (
              <>
                <Input
                  label="Qualification"
                  disabled={!canEdit}
                  value={profile.qualification}
                  onChange={(e) => setProfile({ ...profile, qualification: e.target.value })}
                />
                <Select
                  label="Doctor Type"
                  disabled={!canEdit}
                  value={profile.doctorType}
                  onChange={(e) => setProfile({ ...profile, doctorType: e.target.value })}
                  options={['Consulting Doctor', 'Branch Doctor']}
                />
              </>
            )}
            <Input
              label="Contact Number"
              disabled={!canEdit}
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            />
            <Input
              label="Email ID"
              type="email"
              disabled={!canEdit}
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
            />
            <Select
              label="Gender"
              disabled={!canEdit}
              value={profile.gender}
              onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
              options={['Male', 'Female', 'Other']}
            />
            <Input
              label="Joined Date"
              type="date"
              disabled={!canEdit}
              value={profile.joinedDate}
              onChange={(e) => setProfile({ ...profile, joinedDate: e.target.value })}
            />
          </div>

          {canEdit && (
            <div className="flex justify-end border-t border-[#E7ECF2] pt-4">
              <Button type="submit" variant="primary">
                <Save className="h-4 w-4" /> Save Profile
              </Button>
            </div>
          )}
        </form>
      )}

      {!isReceptionist && tab === 'prescription' && (
        <form onSubmit={handleSavePrescriptionSettings} className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="card-surface p-6 space-y-4 lg:col-span-7">
              <h3 className="text-base font-bold text-[#0B1930]">
                Prescription Header &amp; Clinic Info
              </h3>
              <p className="text-xs text-[#5B6B82]">
                Prescriptions automatically pull clinic name, contact number, address, logo, color, and signature from here.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Clinic / Prescription Name"
                  disabled={!canEdit}
                  value={rxSettings.clinicName}
                  onChange={(e) => setRxSettings({ ...rxSettings, clinicName: e.target.value })}
                />
                <Input
                  label="Tagline"
                  disabled={!canEdit}
                  value={rxSettings.tagline}
                  onChange={(e) => setRxSettings({ ...rxSettings, tagline: e.target.value })}
                />
                <Input
                  label="Contact Number"
                  disabled={!canEdit}
                  value={rxSettings.phone}
                  onChange={(e) => setRxSettings({ ...rxSettings, phone: e.target.value })}
                />
                <Input
                  label="Email"
                  type="email"
                  disabled={!canEdit}
                  value={rxSettings.email}
                  onChange={(e) => setRxSettings({ ...rxSettings, email: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-[#0B1930]">Clinic Address</label>
                <textarea
                  rows={3}
                  disabled={!canEdit}
                  value={rxSettings.address}
                  onChange={(e) => setRxSettings({ ...rxSettings, address: e.target.value })}
                  placeholder="Full street address, city, pin code..."
                  className="w-full rounded-[10px] border border-[#E7ECF2] bg-white px-3 py-2 text-sm text-[#0B1930] focus:border-[#142B4A] focus:outline-none disabled:bg-[#F7F9FC]"
                />
              </div>


             <div className="space-y-4"> {/* Title-kum colors-kum idayala vertical gap */}
 <h3 className="text-base font-bold text-[#0B1930]">
                Prescription Color Theme
              </h3>

  <div className="flex flex-wrap items-center gap-5"> {/* Circles-ku idayala horizontal gap */}
    <input
      type="color"
      disabled={!canEdit}
      value={rxSettings.accentColor}
      onChange={(e) => setRxSettings({ ...rxSettings, accentColor: e.target.value })}
      className="h-10 w-14 cursor-pointer rounded-xl border border-[#CBD5E1] bg-white p-1"
    />
    {COLOR_SWATCHES.map((swatch) => (
      <button
        key={swatch}
        type="button"
        disabled={!canEdit}
        onClick={() => setRxSettings({ ...rxSettings, accentColor: swatch })}
        style={{ backgroundColor: swatch }}
        className={`h-8 w-8 rounded-full border-2 transition cursor-pointer ${
          rxSettings.accentColor === swatch
            ? 'border-slate-900 scale-110'
            : 'border-white shadow'
        }`}
        title={swatch}
      />
    ))}
  </div>
</div>


              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                <div className="rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-[#0B1930]">Prescription Logo</p>
                  <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-2">
                    {rxSettings.logoUrl ? (
                      <img
                        src={rxSettings.logoUrl}
                        alt="Rx Logo"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-slate-400">No logo uploaded</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B1930] hover:bg-slate-50">
                      <Upload className="h-3.5 w-3.5" /> Upload Logo
                      <input
                        type="file"
                        accept="image/*"
                        disabled={!canEdit}
                        onChange={(e) =>
                          readImageFile(e.target.files?.[0], (url) =>
                            setRxSettings((prev) => ({ ...prev, logoUrl: url }))
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {rxSettings.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setRxSettings((prev) => ({ ...prev, logoUrl: '' }))}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7ECF2] bg-[#F7F9FC] p-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-[#0B1930] flex items-center gap-1.5">
                    <PenTool className="h-3.5 w-3.5" /> Doctor Signature
                  </p>
                  <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-2">
                    {rxSettings.signatureUrl ? (
                      <img
                        src={rxSettings.signatureUrl}
                        alt="Doctor Signature"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-slate-400">No signature uploaded</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B1930] hover:bg-slate-50">
                      <Upload className="h-3.5 w-3.5" /> Upload Signature
                      <input
                        type="file"
                        accept="image/*"
                        disabled={!canEdit}
                        onChange={(e) =>
                          readImageFile(e.target.files?.[0], (url) =>
                            setRxSettings((prev) => ({ ...prev, signatureUrl: url }))
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {rxSettings.signatureUrl && (
                      <button
                        type="button"
                        onClick={() => setRxSettings((prev) => ({ ...prev, signatureUrl: '' }))}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {canEdit && (
                <div className="flex justify-end border-t border-[#E7ECF2] pt-4">
                  <Button type="submit" variant="primary">
                    <Save className="h-4 w-4" /> Save Prescription Setup
                  </Button>
                </div>
              )}
            </div>

            {/* Restored Prescription Preview Card */}
            <div className="card-surface p-6 space-y-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#0B1930]">Prescription Preview</h3>
                <Badge variant="info">Live</Badge>
              </div>

              <div className="rounded-2xl border border-[#E7ECF2] bg-white p-4 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: rxSettings.accentColor }}>
                  <div className="flex items-start gap-2.5">
                    {rxSettings.logoUrl ? (
                      <img
                        src={rxSettings.logoUrl}
                        alt="Clinic Logo"
                        className="h-11 w-11 rounded-lg object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">
                        Rx
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold" style={{ color: rxSettings.accentColor }}>
                        {rxSettings.clinicName || 'Dental Clinic'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {rxSettings.tagline || 'Multi-Specialty Dental Studio'}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {[rxSettings.address, rxSettings.phone, rxSettings.email].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-[10px] text-slate-500">
                    
                    <p className="font-semibold text-slate-800">{currentUser.name}</p>
                    <p>ID: {profile.staffId || currentUser.staffId}</p>
                  </div>
                </div>

            
                <div className="space-y-1.5 text-[11px]">
                  <p className="font-semibold" style={{ color: rxSettings.accentColor }}>
                    Medications
                  </p>
            
                  {rxSettings.defaultNotes && (
                    <p className="text-[10px] text-slate-500">{rxSettings.defaultNotes}</p>
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <div className="text-right">
                    {rxSettings.signatureUrl ? (
                      <img
                        src={rxSettings.signatureUrl}
                        alt="Signature Preview"
                        className="ml-auto h-10 object-contain"
                      />
                    ) : (
                      <div className="ml-auto h-8 w-24 border-b border-slate-400" />
                    )}
                    <p className="text-[11px] font-semibold text-slate-800">{currentUser.name}</p>
                    <p className="text-[10px] text-slate-400">Authorized Signature</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {tab === 'security' && (
        <form onSubmit={handlePasswordChange} className="card-surface p-6 space-y-4 max-w-lg">
          <Input
            label="Current Password"
            type="password"
            value={pwd.current}
            onChange={(e) => setPwd({ ...pwd, current: e.target.value })}
          />
          <Input
            label="New Password"
            type="password"
            value={pwd.next}
            onChange={(e) => setPwd({ ...pwd, next: e.target.value })}
          />
          <Input
            label="Confirm New Password"
            type="password"
            value={pwd.confirm}
            onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
          />
          {pwdErr && <p className="text-xs font-medium text-rose-600">{pwdErr}</p>}
          <Button type="submit" variant="primary">
            Update Password
          </Button>
        </form>
      )}

      {!isReceptionist && tab === 'notifications' && (
        <div className="card-surface p-6 space-y-4 max-w-xl">
          {[
            ['appointments', 'New appointment bookings & reminders'],
            ['cancellations', 'Appointment cancellations & no-shows'],
            ['payments', 'Invoices, bills & payment receipts'],
            ['inventoryAlerts', 'Low stock & expiry alerts'],
            ['approvals', 'Pending staff & expense approvals'],
            ['emailDigest', 'Daily summary email digest'],
          ].map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between rounded-xl border border-[#E7ECF2] px-4 py-3 cursor-pointer"
            >
              <span className="text-sm font-medium text-[#0B1930]">{label}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[key])}
                onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })}
                className="h-4 w-4 accent-[#142B4A]"
              />
            </label>
          ))}
          <Button type="button" variant="primary" onClick={handleSavePrefs}>
            <Save className="h-4 w-4" /> Save Preferences
          </Button>
        </div>
      )}

      {tab === 'account' && (
        <div className="card-surface p-6 space-y-3 max-w-xl text-sm">
          <div className="flex justify-between border-b border-[#E7ECF2] py-2">
            <span className="text-[#5B6B82]">Clinic</span>
            <span className="font-semibold text-[#0B1930]">
              {profile.hospitalName || currentClinic?.name}
            </span>
          </div>
          <div className="flex justify-between border-b border-[#E7ECF2] py-2">
            <span className="text-[#5B6B82]">Branch</span>
            <span className="font-semibold text-[#0B1930]">{currentBranch}</span>
          </div>
          <div className="flex justify-between border-b border-[#E7ECF2] py-2">
            <span className="text-[#5B6B82]">Role</span>
            <span className="font-semibold text-[#0B1930] capitalize">{currentUser.role}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-[#5B6B82]">Staff / Doctor ID</span>
            <span className="font-semibold text-[#0B1930]">
              {profile.staffId || currentUser.staffId}
            </span>
          </div>
        </div>
      )}

      {/* Re-login within 15 days -> Cancel Delete Popup */}
      {!isReceptionist && cancelDeletePopupOpen && pendingDeletion && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E7ECF2] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-base font-bold text-[#0B1930]">Account Deletion Pending</h3>
                <p className="text-xs text-[#5B6B82]">
                  {daysRemaining} day{daysRemaining === 1 ? '' : 's'} left before permanent deletion
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#5B6B82]">
              Your account is scheduled for deletion on{' '}
              <span className="font-semibold text-[#0B1930]">
                {formatDate(pendingDeletion.scheduledDeletionAt)}
              </span>
              . Click Cancel Delete to keep your account and all stored data.
            </p>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCancelDeletePopupOpen(false)}
                className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0B1930] hover:bg-slate-50 cursor-pointer"
              >
                Keep Pending
              </button>
              <button
                type="button"
                onClick={handleCancelScheduledDeletion}
                className="rounded-xl bg-[#142B4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1930] cursor-pointer"
              >
                Cancel Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Welcome Back Popup after Cancelling Delete */}
      {welcomeBackPopupOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#E7ECF2] bg-white p-6 shadow-2xl text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#0B1930]">Deletion Cancelled</h3>
              <p className="text-sm font-medium text-[#142B4A]">
                Thank you for coming, you are welcome
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWelcomeBackPopupOpen(false)}
              className="w-full rounded-xl bg-[#142B4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1930] cursor-pointer"
            >
              Continue to Settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
