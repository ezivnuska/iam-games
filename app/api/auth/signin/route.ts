// app/api/auth/signin/route.ts

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectToDatabase } from '@/app/lib/mongoose';
import UserModel from '@/app/lib/models/user';
import { encodeNextAuthCookie, getNextAuthCookieName } from '@/app/lib/utils/auth/nextauth';
import { VERIFICATION_CUTOFF } from '@iam/shared-types';

export async function POST(req: NextRequest): Promise<Response> {
    try {
        const { email, password } = await req.json();
        if (!email || !password) {
            return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
        }

        await connectToDatabase();
        const user = await UserModel.findOne({ email }).select('password verified createdAt username role email');
        if (!user) {
            return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
        }

        const valid = await bcrypt.compare(password, user.password);
        if (!valid) {
            return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
        }

        if (user.createdAt >= VERIFICATION_CUTOFF && !user.verified) {
            return NextResponse.json(
                { error: 'verify:Please verify your email before signing in.' },
                { status: 403 }
            );
        }

        const id = (user._id as { toString(): string }).toString();
        const token = await encodeNextAuthCookie({
            id,
            username: user.username,
            role: user.role,
            email: user.email,
            emailVerified: null,
        });

        const isProduction = process.env.NODE_ENV === 'production';
        const res = NextResponse.json({ user: { id, username: user.username, role: user.role } });
        res.cookies.set(getNextAuthCookieName(), token, {
            httpOnly: true,
            secure: isProduction,
            sameSite: 'lax',
            path: '/',
            maxAge: 60 * 60 * 24 * 30,
            domain: isProduction ? '.iameric.me' : undefined,
        });
        return res;
    } catch (err) {
        console.error('[signin] Error:', err);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
