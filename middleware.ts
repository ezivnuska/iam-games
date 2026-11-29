import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { decodeNextAuthCookie } from '@/app/lib/utils/auth/nextauth';

async function isAuthenticated(req: NextRequest): Promise<boolean> {
    const user = await decodeNextAuthCookie(req.cookies);
    return user !== null;
}

export async function middleware(req: NextRequest) {
    // GET /api/tiles/scores is a public leaderboard — only POST/DELETE need auth
    if (req.nextUrl.pathname === '/api/tiles/scores' && req.method === 'GET') {
        return NextResponse.next();
    }

    if (!(await isAuthenticated(req))) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        '/api/auth/session-token',
        '/api/poker/delete',
        '/api/poker/reset-singleton',
        '/api/tiles/scores',
    ],
};
