'use client';

import { EyeIcon } from '@heroicons/react/24/outline';

export default function WatcherCount({ count }: { count: number }) {
    if (count === 0) return null;
    return (
        <div className='flex items-center gap-1 text-white/40 select-none'>
            <EyeIcon className='w-4 h-4' />
            <span className='text-sm'>{count}</span>
        </div>
    );
}
