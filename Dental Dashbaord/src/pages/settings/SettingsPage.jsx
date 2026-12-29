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
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Avatar,
  Badge,
  Tabs,
  Checkbox,
} from '../../components/ui';
import { formatDate } from '../../utils/formatters';

const RX_SETTINGS_STORAGE_KEY = 'dentaflow_rx_settings_v1';
const DOCTOR_PHOTO_STORAGE_KEY = 'dentaflow_doctor_photos_v1';
const ADD_BRANCH_DRAFT_KEY = 'dentaflow_add_branch_draft_v1';

const COLOR_SWATCHES = ['#142B4A', '#0F766E', '#1D4ED8', '#4338CA', '#0B1930'];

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
  const canEdit = typeof can === 'function' ? can('settings', 'edit') : true;
  const activeAvatarPhoto = profile.photoUrl || doctorPhotos[currentUser.id] || '';

  const currentBranch =
    toBranchLabel(profile.assignedBranch) ||
    toBranchLabel(currentUser.assignedBranch) ||
    toBranchLabel(currentClinic?.branches?.[0]) ||
    '';

  const rawBranches = [
    currentBranch,
    ...(Array.isArray(currentUser.authorizedBranches) ? currentUser.authorizedBranches : []),
    ...(Array.isArray(currentClinic?.branches) ? currentClinic.branches : []),
  ];

  const allBranches = Array.from(
    new Set(rawBranches.map(toBranchLabel).filter(Boolean))
  );

  const toggleBranchMenu = () => {
    if (branchMenuOpen) {
      setBranchMenuOpen(false);
      return;
    }
    const rect = branchBtnRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 256;
      const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
      setMenuPos({ top: rect.bottom + 8, left });
    }
    setBranchMenuOpen(true);
  };

  const handleSelectBranch = (branchName) => {
    const cleanBranch = toBranchLabel(branchName);
    if (!cleanBranch) return;
    setProfile((prev) => ({ ...prev, assignedBranch: cleanBranch }));
    if (typeof updateStaffMember === 'function') {
      updateStaffMember(currentUser.id, { assignedBranch: cleanBranch });
    }
    setBranchMenuOpen(false);
    pushToast?.(`Switched branch to ${cleanBranch}.`, 'success');
  };

  const handleAddMoreBranch = () => {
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
      authorizedBranches: allBranches,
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

    navigate('/signup', {
      replace: true,
      state: payload,
    });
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
    updateStaffMember(currentUser.id, {
      ...profile,
      name: fullName,
    });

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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Profile & Settings"
        subtitle="Manage your profile, doctor photo, clinic contact details, and prescription branding."
      />

      {/* Summary Banner */}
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
              {currentUser.isClinicAdmin && <Badge variant="navy">Clinic Admin</Badge>}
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

        {/* Center Branch Dropdown + Logout */}
        <div className="flex items-center gap-3">
          <button
            ref={branchBtnRef}
            type="button"
            onClick={toggleBranchMenu}
            className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1930] hover:bg-slate-50 cursor-pointer"
          >
            <Building2 className="h-4 w-4 text-[#142B4A]" />
            <span>{currentBranch || 'Select Branch'}</span>
            <ChevronDown className="h-4 w-4 text-slate-500" />
          </button>

          {branchMenuOpen && (
            <div
              ref={branchMenuRef}
              style={{ top: menuPos.top, left: menuPos.left, width: 256 }}
              className="fixed z-[9999] rounded-xl border border-[#E7ECF2] bg-white p-1.5 shadow-xl"
            >
              {allBranches.map((branch, idx) => (
                <button
                  key={`${branch}-${idx}`}
                  type="button"
                  onClick={() => handleSelectBranch(branch)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                    branch === currentBranch
                      ? 'bg-[#EEF4FF] font-semibold text-[#142B4A]'
                      : 'text-[#0B1930] hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{branch}</span>
                  {idx === 0 && (
                    <span className="ml-2 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      Current
                    </span>
                  )}
                </button>
              ))}
              {allBranches.length > 0 && <div className="my-1 border-t border-[#E7ECF2]" />}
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
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'profile', label: 'Edit Profile & Clinic', icon: User },
          { key: 'prescription', label: 'Prescription Setup', icon: FileText },
          { key: 'security', label: 'Change Password', icon: Lock },
          { key: 'notifications', label: 'Notifications', icon: Bell },
          { key: 'account', label: 'Account Info', icon: ShieldCheck },
        ]}
      />

      {tab === 'profile' && (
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

      {tab === 'prescription' && (
        <form onSubmit={handleSavePrescriptionSettings} className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="card-surface p-6 space-y-4 lg:col-span-7">
              <h3 className="text-base font-bold text-[#0B1930]">
                Prescription Header & Clinic Info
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

              <div className="space-y-2">
                <label className="text-[13px] font-semibold text-[#0B1930]">
                  Prescription Color Theme
                </label>
                <div className="flex flex-wrap items-center gap-3">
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

            <div className="card-surface p-6 space-y-4 lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Live Prescription Preview
              </p>
              <div className="rounded-2xl border border-[#E7ECF2] bg-white p-5 space-y-4">
                <div
                  className="flex items-start justify-between gap-3 pb-3 border-b-2"
                  style={{ borderColor: rxSettings.accentColor }}
                >
                  <div className="flex items-start gap-2.5">
                    {rxSettings.logoUrl && (
                      <img
                        src={rxSettings.logoUrl}
                        alt="Logo"
                        className="h-11 w-11 rounded-lg border border-slate-200 object-contain p-0.5"
                      />
                    )}
                    <div>
                      <h4
                        className="text-sm font-bold"
                        style={{ color: rxSettings.accentColor }}
                      >
                        {rxSettings.clinicName || 'Clinic Name'}
                      </h4>
                      <p className="text-[11px] text-slate-500">{rxSettings.tagline}</p>
                      <p className="text-[10px] text-slate-400">
                        {rxSettings.address} · {rxSettings.phone}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <p className="font-semibold text-slate-900">℞ Sample Medicine Row</p>
                  <p className="text-[11px] text-slate-500">Tab. Zerodol-SP — 1 tab · 5 days</p>
                </div>

                <div className="flex justify-end pt-4">
                  <div className="border-t border-slate-700 px-5 pt-1 text-center">
                    {rxSettings.signatureUrl && (
                      <img
                        src={rxSettings.signatureUrl}
                        alt="Signature"
                        className="mx-auto mb-1 h-9 object-contain"
                      />
                    )}
                    <p className="text-xs font-bold text-slate-900">{currentUser.name}</p>
                    <p className="text-[10px] text-slate-400">Authorized Signature</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {tab === 'security' && (
        <form onSubmit={handlePasswordChange} className="card-surface max-w-lg p-6 space-y-4">
          {pwdErr && (
            <div className="rounded-[10px] bg-[#FDEEEF] p-3 text-xs text-[#C84349]">{pwdErr}</div>
          )}
          <Input
            label="Current Password"
            type="password"
            required
            value={pwd.current}
            onChange={(e) => setPwd({ ...pwd, current: e.target.value })}
          />
          <Input
            label="New Password"
            type="password"
            required
            value={pwd.next}
            onChange={(e) => setPwd({ ...pwd, next: e.target.value })}
          />
          <Input
            label="Confirm New Password"
            type="password"
            required
            value={pwd.confirm}
            onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
          />
          <Button type="submit" variant="primary">
            Update Password
          </Button>
        </form>
      )}

      {tab === 'notifications' && (
        <div className="card-surface max-w-xl p-6 space-y-4">
          {[
            { key: 'appointments', label: 'New Appointment Alerts', desc: 'Notify when a patient books or checks in.' },
            { key: 'cancellations', label: 'Appointment Cancellations', desc: 'Immediate alert on cancelled slots.' },
            { key: 'payments', label: 'Payments & Pending Bills', desc: 'Daily updates on collected and overdue invoices.' },
            { key: 'inventoryAlerts', label: 'Low Stock & Expiry Warnings', desc: 'Alert when supplies fall below threshold.' },
            { key: 'approvals', label: 'Registration Approvals', desc: 'Notify when new staff request clinic access.' },
            { key: 'emailDigest', label: 'Daily Email Summary Digest', desc: 'Integration-ready summary report toggle.' },
          ].map((item) => (
            <div key={item.key} className="rounded-[12px] border border-[#E7ECF2] p-3.5">
              <Checkbox
                label={item.label}
                description={item.desc}
                checked={prefs[item.key]}
                onChange={() => setPrefs({ ...prefs, [item.key]: !prefs[item.key] })}
              />
            </div>
          ))}
          <Button variant="primary" onClick={handleSavePrefs}>
            Save Preferences
          </Button>
        </div>
      )}

      {tab === 'account' && (
        <div className="card-surface max-w-xl p-6 space-y-3 text-sm">
          <div className="flex justify-between border-b border-[#E7ECF2] pb-2.5">
            <span className="text-[#8492A6]">Account Role</span>
            <strong className="capitalize">{currentUser.role}</strong>
          </div>
          <div className="flex justify-between border-b border-[#E7ECF2] pb-2.5">
            <span className="text-[#8492A6]">Account Status</span>
            <Badge variant="success" dot>
              {currentUser.status}
            </Badge>
          </div>
          <div className="flex justify-between border-b border-[#E7ECF2] pb-2.5">
            <span className="text-[#8492A6]">Permission Source</span>
            <strong>{currentUser.customPermissions ? 'Individual Override' : 'Role Default'}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8492A6]">Authorized Branches</span>
            <strong>
              {(currentUser.authorizedBranches || [currentUser.assignedBranch])
                .map(toBranchLabel)
                .filter(Boolean)
                .join(', ')}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
}
