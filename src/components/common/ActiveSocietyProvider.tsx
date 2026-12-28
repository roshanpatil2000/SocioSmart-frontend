'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';
import { ROLES } from '@/lib/constants';

export interface ActiveSocietyOption {
  id: number;
  name: string;
  code: string;
  city: string;
  state?: string;
}

interface ActiveSocietyContextValue {
  societies: ActiveSocietyOption[];
  activeSocietyId: number | null;
  activeSociety: ActiveSocietyOption | null;
  setActiveSocietyId: (id: number) => void;
  isSuperAdmin: boolean;
}

const STORAGE_KEY = 'sm_admin_society_id';

const ActiveSocietyContext = createContext<ActiveSocietyContextValue>({
  societies: [],
  activeSocietyId: null,
  activeSociety: null,
  setActiveSocietyId: () => {},
  isSuperAdmin: false,
});

export function ActiveSocietyProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userSocietyId, setUserSocietyId] = useState<number | null>(null);

  useEffect(() => {
    const user = getStoredUser();
    setUserRole(user?.role ?? null);
    setUserSocietyId(user?.societyId ?? null);

    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paramId = Number(params.get('societyId') ?? params.get('id') ?? 0);
    if (paramId > 0) {
      localStorage.setItem(STORAGE_KEY, String(paramId));
      setSelectedId(paramId);
      return;
    }
    const stored = Number(localStorage.getItem(STORAGE_KEY) || 0);
    if (stored > 0) {
      setSelectedId(stored);
    }
  }, []);

  const isSuperAdmin = userRole === ROLES.SUPER_ADMIN;

  const { data: societies = [] } = useQuery<ActiveSocietyOption[]>({
    queryKey: ['global-active-societies'],
    enabled: Boolean(userRole),
    staleTime: 60_000,
    queryFn: () => {
      const token = getToken();
      return apiRequest<ActiveSocietyOption[]>('/societies', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }).catch(() => []);
    },
  });

  const activeSocietyId = useMemo(() => {
    if (!isSuperAdmin && userSocietyId) return userSocietyId;
    if (selectedId && societies.some((s) => s.id === selectedId)) {
      return selectedId;
    }
    return societies[0]?.id ?? userSocietyId ?? null;
  }, [isSuperAdmin, userSocietyId, selectedId, societies]);

  const activeSociety = useMemo(
    () => societies.find((s) => s.id === activeSocietyId) ?? null,
    [societies, activeSocietyId],
  );

  const setActiveSocietyId = useCallback(
    (id: number) => {
      setSelectedId(id);
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, String(id));
      }
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const value = useMemo<ActiveSocietyContextValue>(
    () => ({
      societies,
      activeSocietyId,
      activeSociety,
      setActiveSocietyId,
      isSuperAdmin,
    }),
    [societies, activeSocietyId, activeSociety, setActiveSocietyId, isSuperAdmin],
  );

  return (
    <ActiveSocietyContext.Provider value={value}>
      {children}
    </ActiveSocietyContext.Provider>
  );
}

export function useActiveSociety(): ActiveSocietyContextValue {
  return useContext(ActiveSocietyContext);
}
