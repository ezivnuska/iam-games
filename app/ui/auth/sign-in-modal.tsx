'use client';

import { Modal } from '@iam/ui';
import SignInForm from './sign-in-form';

interface SignInModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function SignInModal({ isOpen, onClose }: SignInModalProps) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            className='bg-black/70 animate-[overlay-in_0.2s_ease-out]'
            contentClassName='relative w-full max-w-sm rounded-lg bg-gray-900 border border-white/10 p-6 shadow-xl animate-[fade-in_0.25s_ease-out]'
        >
            <SignInForm onSuccess={onClose} />
        </Modal>
    );
}
