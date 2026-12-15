export type { SessionUser } from '@iam/auth';
export { requireAuth, getSessionUser, getNextAuthCookieName, decodeNextAuthCookie, encodeNextAuthCookie } from '@iam/auth';

export function getSecret(): Uint8Array {
    const secret = process.env.GAMES_TOKEN_SECRET;
    if (!secret) throw new Error('GAMES_TOKEN_SECRET is not set');
    return new TextEncoder().encode(secret);
}
