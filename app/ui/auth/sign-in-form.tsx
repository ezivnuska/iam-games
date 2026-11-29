'use client';

import { useState, useRef } from 'react';
import { ubuntu, Button } from '@iam/ui';
import { AtSymbolIcon, KeyIcon, ExclamationCircleIcon } from '@heroicons/react/24/outline';
import { useUser } from '@/app/lib/providers/user-provider';

const MAIN_APP_URL = process.env.NEXT_PUBLIC_MAIN_APP_URL || 'https://iameric.me';

interface SignInFormProps {
    onSuccess: () => void;
}

export default function SignInForm({ onSuccess }: SignInFormProps) {
    const { completeSignIn } = useUser();
    const [error, setError] = useState<string | undefined>();
    const [isPending, setIsPending] = useState(false);
    const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
    const emailRef = useRef<HTMLInputElement>(null);

    const isVerifyError = !!error?.startsWith('verify:');
    const displayError = isVerifyError ? error!.slice(7) : error;

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(undefined);
        setIsPending(true);

        const form = e.currentTarget;
        const email = (form.elements.namedItem('email') as HTMLInputElement).value;
        const password = (form.elements.namedItem('password') as HTMLInputElement).value;

        try {
            const res = await fetch('/games/api/auth/signin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.error || 'Something went wrong.');
                return;
            }

            await completeSignIn();
            onSuccess();
        } catch {
            setError('Something went wrong.');
        } finally {
            setIsPending(false);
        }
    }

    async function handleResend() {
        const email = emailRef.current?.value;
        if (!email) return;
        setResendStatus('sending');
        try {
            const res = await fetch(`${MAIN_APP_URL}/api/resend-verification`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
            });
            setResendStatus(res.ok ? 'sent' : 'idle');
        } catch {
            setResendStatus('idle');
        }
    }

    return (
        <form onSubmit={handleSubmit} className='space-y-3'>
            <div className='flex-1'>
                <h1 className={`${ubuntu.className} mb-3 text-2xl text-white`}>
                    Sign in to continue
                </h1>

                <div className='w-full'>
                    <label className='mb-2 mt-3 block text-sm font-medium text-white/80' htmlFor='email'>
                        Email
                    </label>
                    <div className='relative'>
                        <input
                            ref={emailRef}
                            id='email'
                            name='email'
                            type='email'
                            placeholder='Enter your email address'
                            required
                            className='peer block w-full rounded-md border border-white/20 bg-white/5 text-white py-[9px] pl-10 text-sm outline-2 placeholder:text-white/30 focus:border-white/40 focus:outline-none'
                        />
                        <AtSymbolIcon className='pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/30 peer-focus:text-white/60' />
                    </div>

                    <label className='mb-2 mt-3 block text-sm font-medium text-white/80' htmlFor='password'>
                        Password
                    </label>
                    <div className='relative'>
                        <input
                            id='password'
                            name='password'
                            type='password'
                            placeholder='Enter password'
                            required
                            minLength={6}
                            className='peer block w-full rounded-md border border-white/20 bg-white/5 text-white py-[9px] pl-10 text-sm outline-2 placeholder:text-white/30 focus:border-white/40 focus:outline-none'
                        />
                        <KeyIcon className='pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/30 peer-focus:text-white/60' />
                    </div>
                </div>

                <Button
                    type='submit'
                    className='mt-4 w-full bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200'
                    aria-disabled={isPending}
                >
                    {isPending ? 'Signing in…' : 'Sign in'}
                </Button>

                {displayError && (
                    <div className='mt-2 space-y-1'>
                        <div className='flex h-8 items-end space-x-1'>
                            <ExclamationCircleIcon className='h-5 w-5 text-red-400' />
                            <p className='text-sm text-red-400'>{displayError}</p>
                        </div>
                        {isVerifyError && (
                            <div className='text-xs text-white/50'>
                                {resendStatus === 'sent' ? (
                                    <span>Verification email sent. Check your inbox.</span>
                                ) : (
                                    <button
                                        type='button'
                                        onClick={handleResend}
                                        disabled={resendStatus === 'sending'}
                                        className='text-blue-400 underline disabled:opacity-50'
                                    >
                                        {resendStatus === 'sending' ? 'Sending…' : 'Resend verification email'}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </form>
    );
}
