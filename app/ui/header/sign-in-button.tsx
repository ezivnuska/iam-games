'use client';

import { Button } from '@iam/ui';

export default function SignInButton({ onClick }: { onClick: () => void }) {
    return (
        <Button
            onClick={onClick}
            size='sm'
            className='bg-black text-white border border-white hover:bg-white hover:text-black'
        >
            Sign In
        </Button>
    );
}
