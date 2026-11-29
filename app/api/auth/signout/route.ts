// app/api/auth/signout/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getNextAuthCookieName } from '@/app/lib/utils/auth/nextauth';

export async function POST(req: NextRequest): Promise<Response> {
    const isProduction = process.env.NODE_ENV === 'production';
    const res = NextResponse.json({ url: '/' });

    res.cookies.set(getNextAuthCookieName(), '', {
        maxAge: 0,
        path: '/',
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        domain: isProduction ? '.iameric.me' : undefined,
    });

    return res;
}
