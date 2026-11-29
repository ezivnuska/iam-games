// app/api/users/by-id/[id]/route.ts

import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import { requireAuth, getSecret } from "@/app/lib/utils/auth";

const MAIN_APP_URL = process.env.NEXT_PUBLIC_MAIN_APP_URL || 'https://iameric.me';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const user = await requireAuth();

        const token = await new SignJWT({ id: user.id, username: user.username, role: user.role })
            .setProtectedHeader({ alg: 'HS256' })
            .setIssuedAt()
            .setExpirationTime('1m')
            .sign(getSecret());

        const res = await fetch(`${MAIN_APP_URL}/api/mobile/users/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
        });

        if (res.status === 404) return NextResponse.json({ error: "User not found" }, { status: 404 });
        if (res.status === 401) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        if (!res.ok) return NextResponse.json({ error: "Failed to fetch user" }, { status: 500 });

        const data = await res.json();
        return NextResponse.json(data.user);
    } catch (err) {
        if (err instanceof Error && err.message === 'Unauthorized') {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        console.error("Error fetching user by ID:", err);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
