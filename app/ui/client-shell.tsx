'use client';

import { Screen, FooterProvider, useFooter, useAppHeight, useHorizontalLayout, AuthControls } from '@iam/ui';
import GameNav from '@/app/ui/header/game-nav';
import { TitleProvider, useTitle } from '@/app/lib/providers/title-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { MAIN_APP_URL } from '@/app/lib/config';

interface ClientShellProps {
    children: React.ReactNode;
}

function ShellInner({ children }: ClientShellProps) {
    const { footer } = useFooter();
    const { title, screenLayout, headerExtra } = useTitle();
    const isLandscape = useHorizontalLayout();
    const { user, signIn } = useUser();
    useAppHeight();

    const authUser = user && !user.isGuest ? user : null;
    const profileUrl = authUser ? `${MAIN_APP_URL}/users/${authUser.username}` : undefined;
    const showGameNav = !!authUser || !!title;

    return (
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
            userControls={<AuthControls user={authUser} onSignIn={signIn} profileUrl={profileUrl} />}
            headerEnd={headerExtra}
        >
            {children}
        </Screen>
    );
}

export default function ClientShell({ children }: ClientShellProps) {
    return (
        <FooterProvider>
            <TitleProvider>
                <ShellInner>{children}</ShellInner>
            </TitleProvider>
        </FooterProvider>
    );
}
