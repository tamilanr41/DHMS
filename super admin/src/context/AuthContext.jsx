import { createContext, useCallback, useMemo, useState, useEffect } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import {
  initialMembers,
  DEFAULT_SUPER_ADMIN_PERMISSIONS,
} from '../data/mockMembers';
import { adminAuthApi, setAdminTokens, clearAdminTokens, getAdminTokens } from '../services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useLocalStorage('dentflow_session_v1', {
    isAuthenticated: false,
    memberId: null,
    rememberMe: true,
    lastLogin: null,
  });

  const [profileOverrides, setProfileOverrides] = useLocalStorage(
    'dentflow_profile_overrides_v1',
    {}
  );

  const [apiMember, setApiMember] = useState(null);

  // Restore real JWT session on mount if token exists
  useEffect(() => {
    const { accessToken } = getAdminTokens();
    if (!accessToken) return;
    adminAuthApi
      .me()
      .then((res) => {
        if (res?.member) {
          setApiMember(res.member);
          setSession((prev) => ({
            ...prev,
            isAuthenticated: true,
            memberId: res.member.id,
          }));
        }
      })
      .catch(() => {
        clearAdminTokens();
        setApiMember(null);
      });
  }, [setSession]);

  const login = useCallback(
    async ({ email, password, rememberMe = false }) => {
      try {
        const res = await adminAuthApi.login(email.trim().toLowerCase(), password);
        if (res?.accessToken && res?.member) {
          setAdminTokens(res);
          setApiMember(res.member);
          const now = new Date();
          const lastLogin = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
            2,
            '0'
          )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
            2,
            '0'
          )}:${String(now.getMinutes()).padStart(2, '0')}`;

          setSession({
            isAuthenticated: true,
            memberId: res.member.id,
            rememberMe,
            lastLogin,
          });
          return { ok: true, member: res.member };
        }
        return { ok: false, error: 'Login failed.' };
      } catch (err) {
        return {
          ok: false,
          error: err.message || 'Unable to reach backend API. Ensure server is running on port 4000.',
        };
      }
    },
    [setSession]
  );

  const logout = useCallback(() => {
    adminAuthApi.logout();
    setApiMember(null);
    setSession({
      isAuthenticated: false,
      memberId: null,
      rememberMe: false,
      lastLogin: null,
    });
  }, [setSession]);

  const switchDemoAccount = useCallback(
    (memberId) => {
      setSession((prev) => ({
        ...prev,
        isAuthenticated: true,
        memberId,
      }));
    },
    [setSession]
  );

  const updateCurrentProfile = useCallback(
    (memberId, patch) => {
      setProfileOverrides((prev) => ({
        ...prev,
        [memberId]: { ...(prev[memberId] || {}), ...patch },
      }));
    },
    [setProfileOverrides]
  );

  const getCurrentUser = useCallback(
    (membersList = initialMembers) => {
      if (!session?.isAuthenticated || !session?.memberId) return null;
      const base =
        (apiMember && apiMember.id === session.memberId ? apiMember : null) ||
        membersList.find((m) => m.id === session.memberId) ||
        membersList[0];
      if (!base) return null;
      const override = profileOverrides[base.id] || {};
      return {
        ...base,
        ...override,
        permissions:
          base.role === 'Super Admin'
            ? { ...DEFAULT_SUPER_ADMIN_PERMISSIONS }
            : base.permissions || {},
      };
    },
    [session, profileOverrides, apiMember]
  );

  const value = useMemo(
    () => ({
      session,
      isAuthenticated: Boolean(session?.isAuthenticated),
      login,
      logout,
      switchDemoAccount,
      updateCurrentProfile,
      getCurrentUser,
    }),
    [session, login, logout, switchDemoAccount, updateCurrentProfile, getCurrentUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
