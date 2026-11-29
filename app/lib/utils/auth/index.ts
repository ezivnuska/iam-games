// app/lib/utils/auth/index.ts

import { cookies } from 'next/headers';
import { UserRole } from '@/app/lib/definitions/user';
import { decodeNextAuthCookie } from './nextauth';

export interface SessionUser {
    id: string;
    username: string;
    role: UserRole;
}

export function getSecret(): Uint8Array {
    const secret = process.env.GAMES_TOKEN_SECRET;
    if (!secret) throw new Error('GAMES_TOKEN_SECRET is not set');
    return new TextEncoder().encode(secret);
}

export async function requireAuth(): Promise<SessionUser> {
    const cookieStore = await cookies();
    const user = await decodeNextAuthCookie(cookieStore);
    if (user) return user;
    throw new Error('Unauthorized');
}

export async function getSessionUser(): Promise<SessionUser | null> {
    try {
        return await requireAuth();
    } catch {
        return null;
    }
}
