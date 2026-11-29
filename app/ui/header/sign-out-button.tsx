'use client';

import { useState } from 'react';
import { useUser } from '@/app/lib/providers/user-provider';

export default function SignOutButton() {
    const { status, signOut } = useUser();
    const [confirming, setConfirming] = useState(false);
    const isSigningOut = status === 'signing-out';

    if (confirming) {
        return (
            <div className='flex items-center gap-2'>
                <button
                    onClick={signOut}
                    disabled={isSigningOut}
                    className='px-4 py-2 text-sm font-semibold rounded-lg border border-red-400 text-red-400 hover:bg-red-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default'
                >
                    {isSigningOut ? 'Signing out…' : 'Sign out'}
                </button>
                <button
                    onClick={() => setConfirming(false)}
                    disabled={isSigningOut}
                    className='px-4 py-2 text-sm font-semibold rounded-lg border border-white/50 text-white hover:border-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default'
                >
                    Cancel
                </button>
            </div>
        );
    }

    return (
        <button
            onClick={() => setConfirming(true)}
            disabled={isSigningOut}
            className='self-start px-4 py-2 text-sm font-semibold rounded-lg border border-white/50 text-white hover:border-red-400 hover:text-red-400 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default'
        >
            Sign out
        </button>
    );
}
