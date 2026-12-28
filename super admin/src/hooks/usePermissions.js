import { useCallback } from 'react';
import { useAuth } from './useAuth';

export function usePermissions() {
  const { user, isSuperAdmin } = useAuth();

  const hasPermission = useCallback(
    (permKey) => {
      if (!permKey) return true;
      if (!user) return false;
      if (isSuperAdmin) return true;
      return Boolean(user.permissions?.[permKey]);
    },
    [user, isSuperAdmin]
  );

  const hasAnyPermission = useCallback(
    (permKeys = []) => {
      if (!permKeys.length) return true;
      return permKeys.some((k) => hasPermission(k));
    },
    [hasPermission]
  );

  return {
    permissions: user?.permissions || {},
    hasPermission,
    hasAnyPermission,
    isSuperAdmin,
  };
}
