/**
 * Shared role definitions and default dashboard routes for SocietyManagement.
 * Kept in sync with backend role names.
 */

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  SOCIETY_ADMIN: 'society_admin',
  COMMITTEE_MEMBER: 'committee_member',
  BLOCK_CHAIRMAN: 'block_chairman',
  RESIDENT: 'resident',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

/**
 * Returns the default landing route for an authenticated user based on role.
 */
export function getDashboardRoute(role: string): string {
  switch (role) {
    case ROLES.SUPER_ADMIN:
      return '/admin';
    case ROLES.SOCIETY_ADMIN:
    case ROLES.COMMITTEE_MEMBER:
      return '/society';
    case ROLES.BLOCK_CHAIRMAN:
      return '/chairman';
    case ROLES.RESIDENT:
      return '/resident';
    default:
      return '/login';
  }
}
