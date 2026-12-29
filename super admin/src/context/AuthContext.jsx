import { createContext, useCallback, useMemo, useState, useEffect } from 'react';
import { DEFAULT_SUPER_ADMIN_PERMISSIONS } from '../data/mockMembers';
import {
  adminApi,
  adminAuthApi,
  setAdminTokens,
  clearAdminTokens,
  getAdminTokens,
} from '../services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [apiMember, setApiMember] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Restore real JWT session on mount strictly from backend
  useEffect(() => {
    const { accessToken } = getAdminTokens();
    if (!accessToken) {
      setAuthReady(true);
      return;
    }
    adminAuthApi
      .me()
      .then((res) => {
        if (res?.member) {
          setApiMember(res.member);
        } else {
          clearAdminTokens();
          setApiMember(null);
        }
      })
      .catch(() => {
        clearAdminTokens();
        setApiMember(null);
      })
      .finally(() => {
        setAuthReady(true);
      });
  }, []);

  const login = useCallback(async ({ email, password }) => {
    try {
      const res = await adminAuthApi.login(email.trim().toLowerCase(), password);
      if (res?.accessToken && res?.member) {
        setAdminTokens(res);
        setApiMember(res.member);
        return { ok: true, member: res.member };
      }
      return { ok: false, error: 'Login failed.' };
    } catch (err) {
      return {
        ok: false,
        error: err.message || 'Unable to reach backend API.',
      };
    }
  }, []);

  const logout = useCallback(() => {
    adminAuthApi.logout();
    setApiMember(null);
  }, []);

  const updateCurrentProfile = useCallback(async (_memberId, patch) => {
    const res = await adminApi.updateProfile(patch);
    if (res?.data) {
      setApiMember(res.data);
    }
    return res;
  }, []);

  const getCurrentUser = useCallback(
    (membersList = []) => {
      if (!apiMember) return null;
      const fromList = membersList.find((m) => m.id === apiMember.id);
      const base = fromList ? { ...fromList, ...apiMember } : apiMember;
      return {
        ...base,
        permissions:
          base.role === 'Super Admin'
            ? { ...DEFAULT_SUPER_ADMIN_PERMISSIONS }
            : base.permissions || {},
      };
    },
    [apiMember]
  );

  const value = useMemo(
    () => ({
      session: {
        isAuthenticated: Boolean(apiMember),
        memberId: apiMember?.id || null,
        lastLogin: apiMember?.lastActive || null,
      },
      authReady,
      isAuthenticated: Boolean(apiMember),
      login,
      logout,
      updateCurrentProfile,
      getCurrentUser,
    }),
    [apiMember, authReady, login, logout, updateCurrentProfile, getCurrentUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
