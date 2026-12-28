import { useContext, useMemo } from 'react';
import { AuthContext } from '../context/AuthContext';
import { AppDataContext } from '../context/AppDataContext';

export function useAuth() {
  const auth = useContext(AuthContext);
  const data = useContext(AppDataContext);

  const user = useMemo(() => {
    if (!auth) return null;
    return auth.getCurrentUser(data?.members);
  }, [auth, data?.members]);

  return {
    ...auth,
    user,
    isSuperAdmin: user?.role === 'Super Admin',
  };
}
