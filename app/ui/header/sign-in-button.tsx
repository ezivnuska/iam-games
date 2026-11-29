'use client';

import { Button } from '@iam/ui';
import { useUser } from '@/app/lib/providers/user-provider';

export default function SignInButton() {
    const { signIn } = useUser();

    return (
        <Button
            onClick={signIn}
            size='sm'
            className='bg-black text-white border border-white hover:bg-white hover:text-black'
        >
            Sign In
        </Button>
    );
}
