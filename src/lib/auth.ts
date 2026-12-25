import { apiRequest } from './api';

export type PortalKey = 'admin' | 'society' | 'chairman' | 'resident';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  roleTitle: string;
  societyId: number | null;
  societyName: string | null;
  hasResidentUnits?: boolean;
  hasBuildingAssignments?: boolean;
  availablePortals?: PortalKey[];
}

export interface LoginResponse {
  accessToken: string;
  user: UserProfile;
}

export const PORTAL_META: Record<
  PortalKey,
  { label: string; description: string; href: string; icon: string }
> = {
  admin: {
    label: 'Master Console',
    description: 'Manage societies, subscriptions, demo leads, and audit logs.',
    href: '/admin',
    icon: 'fi-rr-layers',
  },
  society: {
    label: 'Society Management',
    description: 'Manage blocks, wings, units, residents, and notices.',
    href: '/society',
    icon: 'fi-rr-building',
  },
  chairman: {
    label: 'Chairman / Manager',
    description: 'Oversee your assigned buildings, wings, and dues.',
    href: '/chairman',
    icon: 'fi-rr-briefcase',
  },
  resident: {
    label: 'My Home',
    description: 'View your flat details, maintenance bills, and notices.',
    href: '/resident',
    icon: 'fi-rr-home',
  },
};

const TOKEN_STORAGE_KEY = 'sm_access_token';
const USER_STORAGE_KEY = 'sm_user';

export function saveSession(session: LoginResponse): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_STORAGE_KEY, session.accessToken);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(session.user));
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export async function login(
  identifier: string,
  password: string,
): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: identifier.trim(), password }),
  });
}

export async function logout(): Promise<void> {
  const token = getToken();
  if (token) {
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Best-effort audit logging: always clear local session even if the server is unreachable.
    }
  }
  clearSession();
}
