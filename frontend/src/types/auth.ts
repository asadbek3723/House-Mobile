/**
 * Unified Auth Types — Single source of truth for user roles and auth interfaces.
 * 5 roles exist:
 *   user | blogger | super_admin | seller | supervisor
 */

export type UserRole = 'user' | 'blogger' | 'super_admin' | 'seller' | 'supervisor';

export interface User {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    avatarUrl?: string;
    bio?: string;
    username?: string;
    phone?: string;
    isProfessional: boolean;
    isBlocked: boolean;
    address?: string;
    telegram?: string;
    instagram?: string;
    facebook?: string;
    youtube?: string;
    onboardingCompleted?: boolean;
    phoneVerified?: boolean;
    locationCoords?: { lat: number; lng: number };
}

export interface AuthResponse {
    user: User;
    token: string;
}
