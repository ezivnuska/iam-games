// app/api/auth/signout/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { GAMES_SESSION_COOKIE } from '@/app/lib/utils/auth';

export async function POST(req: NextRequest): Promise<Response> {
    const isProduction = process.env.NODE_ENV === 'production';
    const res = NextResponse.json({ url: '/' });

    res.cookies.set(GAMES_SESSION_COOKIE, '', {
        maxAge: 0,
        path: '/',
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
    });

    // Also clear the iam-next-mongo NextAuth session cookie (shared .iameric.me domain)
    const nextAuthCookie = isProduction
        ? '__Secure-next-auth.session-token'
        : 'next-auth.session-token';
    res.cookies.set(nextAuthCookie, '', {
        maxAge: 0,
        path: '/',
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        domain: isProduction ? '.iameric.me' : undefined,
    });

    return res;
}
