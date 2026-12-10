export type UserRole = 'student' | 'reviewer' | 'admin';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
}
