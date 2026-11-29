'use client';

import { useState } from 'react';
import { Button } from '@iam/ui';
import SignInModal from '@/app/ui/auth/sign-in-modal';

export default function SignInButton() {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                size='sm'
                className='bg-black text-white border border-white hover:bg-white hover:text-black'
            >
                Sign In
            </Button>
            <SignInModal isOpen={open} onClose={() => setOpen(false)} />
        </>
    );
}
