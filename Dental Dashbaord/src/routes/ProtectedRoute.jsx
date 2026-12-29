import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button } from '../components/ui';

const ADD_BRANCH_DRAFT_KEY = 'dentaflow_add_branch_draft_v1';

function hasAddBranchDraft(state) {
  if (state?.addBranchMode) return true;
  try {
    const raw = localStorage.getItem(ADD_BRANCH_DRAFT_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed?.addBranchMode);
  } catch {
    return false;
  }
}

export function ProtectedRoute({ moduleKey, action = 'view', allowAddBranch = false, children }) {
  const { currentUser, can } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  if (allowAddBranch) {
    return children;
  }

  if (hasAddBranchDraft(location.state) && location.pathname === '/signup') {
    return children;
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.status !== 'Active') {
    return <Navigate to="/login" replace />;
  }

  if (moduleKey && !can(moduleKey, action)) {
    return (
      <div className="mx-auto mt-14 max-w-lg rounded-[18px] border border-[#E7ECF2] bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#FDEEEF] text-[#E56B70]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-[#0B1930]">Access Restricted</h2>
        <p className="mt-2 text-sm text-[#8492A6]">
          Your current role (<strong className="text-[#172B4D] capitalize">{currentUser.role}</strong>) does not have{' '}
          <strong className="text-[#172B4D]">{action}</strong> permission for the{' '}
          <strong className="text-[#172B4D]">{moduleKey}</strong> module. Please contact your clinic administrator to request access.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="primary" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return children;
}
