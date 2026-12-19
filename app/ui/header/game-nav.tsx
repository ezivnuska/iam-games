'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { usePathname } from 'next/navigation';
import { useHorizontalLayout, PuzzleIcon } from '@iam/ui';

export default function GameNav({ title }: { title: string | null }) {
    const isLandscape = useHorizontalLayout();
    const pathname = usePathname();
    const isHome = pathname === '/';

    const iconSizeClass = isLandscape ? 'w-[56px] h-[56px]' : 'w-[40px] h-[40px]';
    const iconContent = <PuzzleIcon className={isLandscape ? 'w-9 h-9' : 'w-7 h-7'} />;

    return (
        <div className={clsx('flex gap-2', isLandscape ? 'flex-col items-center' : 'flex-row items-center')}>
            {isHome ? (
                <div className={clsx('shrink-0 flex items-center justify-center text-gray-300', iconSizeClass)}>
                    {iconContent}
                </div>
            ) : (
                <Link
                    href='/'
                    className={clsx('shrink-0 flex items-center justify-center text-gray-300 hover:text-white transition-colors', iconSizeClass)}
                    title='Games'
                >
                    {iconContent}
                </Link>
            )}
            {title && (
                <span className={clsx('font-semibold text-white/90 leading-none', isLandscape ? 'text-sm' : 'text-base')}>
                    {title}
                </span>
            )}
        </div>
    );
}
