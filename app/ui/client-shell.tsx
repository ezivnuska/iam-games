'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Screen, FooterProvider, useFooter, useAppHeight, useHorizontalLayout } from '@iam/ui';
import SignInButton from '@/app/ui/header/sign-in-button';
import SignOutButton from '@/app/ui/header/sign-out-button';
import SignInModal from '@/app/ui/auth/sign-in-modal';
import GameNav from '@/app/ui/header/game-nav';
import { TitleProvider, useTitle } from '@/app/lib/providers/title-provider';
import { useUser } from '@/app/lib/providers/user-provider';

interface ClientShellProps {
    children: React.ReactNode;
    loggedIn: boolean;
}

function ShellInner({ children, loggedIn: initialLoggedIn }: ClientShellProps) {
    const { footer } = useFooter();
    const { title, screenLayout, leaveHandler, joinHandler, headerExtra } = useTitle();
    const isLandscape = useHorizontalLayout();
    const pathname = usePathname();
    const { user } = useUser();
    const [showSignIn, setShowSignIn] = useState(false);
    useAppHeight();

    const loggedIn = user !== null;
    const showGameNav = loggedIn || !!title;

    const headerActionButton = leaveHandler ? (
        <button
            onClick={leaveHandler}
            className='text-sm text-white/70 hover:text-white transition-colors px-2 py-1'
        >
            Leave
        </button>
    ) : joinHandler ? (
        <button
            onClick={joinHandler}
            className='text-sm text-white/70 hover:text-white transition-colors px-2 py-1'
        >
            Join game
        </button>
    ) : (!loggedIn && pathname === '/') ? (
        <SignInButton onClick={() => setShowSignIn(true)} />
    ) : loggedIn ? (
        <SignOutButton />
    ) : undefined;

    const headerEnd = (headerExtra || headerActionButton) ? (
        <div className='flex items-center gap-2'>
            {headerExtra}
            {headerActionButton}
        </div>
    ) : undefined;

    return (
        <>
            <Screen
                brandHref='https://iameric.me'
                nav={showGameNav ? (
                    <div className={isLandscape ? 'flex flex-col items-center gap-3' : 'flex flex-row items-center gap-3'}>
                        <GameNav title={title} />
                    </div>
                ) : undefined}
                footer={footer}
                layout={screenLayout}
                centerAside
                headerEnd={headerEnd}
            >
                {children}
            </Screen>
            <SignInModal isOpen={showSignIn} onClose={() => setShowSignIn(false)} />
        </>
    );
}

export default function ClientShell({ children, loggedIn }: ClientShellProps) {
    return (
        <FooterProvider>
            <TitleProvider>
                <ShellInner loggedIn={loggedIn}>{children}</ShellInner>
            </TitleProvider>
        </FooterProvider>
    );
}
