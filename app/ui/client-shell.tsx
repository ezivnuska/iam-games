'use client';

import { ShellScreen, AuthControls, toAuthUser, useHorizontalLayout } from '@iam/ui';
import GameNav from '@/app/ui/header/game-nav';
import { TitleProvider, useTitle } from '@/app/lib/providers/title-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { MAIN_APP_URL } from '@/app/lib/config';

function ShellInner({ children }: { children: React.ReactNode }) {
    const { title, screenLayout, headerExtra } = useTitle();
    const isLandscape = useHorizontalLayout();
    const { user, signIn } = useUser();
    const authUser = toAuthUser(user);
    const profileUrl = authUser ? `${MAIN_APP_URL}/users/${authUser.username}` : undefined;
    const showGameNav = !!authUser || !!title;

    return (
        <ShellScreen
            brandHref='https://iameric.me'
            userControls={<AuthControls user={authUser} onSignIn={signIn} profileUrl={profileUrl} />}
            nav={showGameNav ? (
                <div className={isLandscape ? 'flex flex-col items-center gap-3' : 'flex flex-row items-center gap-3'}>
                    <GameNav title={title} />
                </div>
            ) : undefined}
            layout={screenLayout}
            centerAside
            headerEnd={headerExtra}
        >
            {children}
        </ShellScreen>
    );
}

export default function ClientShell({ children }: { children: React.ReactNode }) {
    return (
        <TitleProvider>
            <ShellInner>{children}</ShellInner>
        </TitleProvider>
    );
}
