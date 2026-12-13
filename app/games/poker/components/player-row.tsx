'use client';

import clsx from 'clsx';
import { UserAvatar } from '@iam/ui';
import Hand from './player-hand';
import { useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import type { Player } from '@/app/games/poker/lib/definitions/poker';

interface PlayerRowProps {
    player: Player;
    index: number;
    currentPlayerIndex: number;
    isCurrentUser: boolean;
    isDealer: boolean;
    isPendingLeave?: boolean;
    isBlindPosting?: boolean;
}

const ACTION_BADGE: Record<string, string> = {
    'Bet':     'bg-orange-500/20 text-orange-300',
    'Raised':  'bg-orange-500/20 text-orange-300',
    'Called':  'bg-blue-500/20 text-blue-300',
    'Checked': 'bg-green-500/20 text-green-300',
    'Folded':  'bg-red-500/20 text-red-400',
    'All-In':  'bg-red-500/20 text-red-300',
};

export default function PlayerRow({
    player,
    index,
    currentPlayerIndex,
    isCurrentUser,
    isDealer,
    isPendingLeave,
    isBlindPosting,
}: PlayerRowProps) {
    const { winner, locked, actionTimer } = useGameState();
    const { getPlayerNotification } = usePlayerNotifications();
    const isCurrentPlayer = index === currentPlayerIndex;
    const isWinner = player.id === winner?.winnerId;
    const isActive = isCurrentPlayer && !player.folded;
    const timerPercentage = useActionTimerPercentage(actionTimer ?? undefined, player.id);

    const actionLabel = getPlayerNotification(player.id)?.message;

    return (
        <div className={clsx(
            'poker-player-row relative flex items-center gap-3 px-3 py-2 h-[76px] overflow-hidden rounded-lg transition-all duration-300',
            {
                'opacity-50': player.isAway || player.folded || isPendingLeave,
                'nm-active bg-black/30 shadow-[0_0_16px_rgba(74,222,128,0.65)] ring-1 ring-green-400': isActive && !isWinner,
                'nm-blind bg-green-900 ring-1 ring-blue-300': !isActive && !isWinner && !!isBlindPosting,
                'bg-green-900 ring-1 ring-white/15': !isActive && !isWinner && !isBlindPosting,
                'nm-winner ring-2 ring-yellow-400': isWinner,
            }
        )}>

            {/* Avatar */}
            <div className='w-[50px] h-[50px] shrink-0'>
                <UserAvatar username={player.username} isAI={player.isAI} />
            </div>

            {/* Username + chips */}
            <div className='flex flex-col min-w-0 flex-1'>
                <span className='text-base font-medium truncate text-white'>{player.username}</span>
                <div className='flex items-center gap-1'>
                    {player.isAllIn && !winner ? (
                        <span className='text-white px-1 py-0.5 bg-red-500 rounded text-xs font-bold'>ALL-IN</span>
                    ) : (
                        <span className='text-sm text-gray-400'>{player.chipCount}</span>
                    )}
                    {isDealer && locked && !winner && (
                        <span className='flex items-center justify-center w-4 h-4 rounded-full bg-yellow-500 text-black text-[10px] font-bold shrink-0'>D</span>
                    )}
                </div>
            </div>

            {/* Right slot: hand for current user / winner reveal; action label for others */}
            <div className='shrink-0 flex items-center justify-center min-w-[60px]'>
                {(isCurrentUser || !!winner) && player.hand.length > 0 && !player.folded ? (
                    <Hand cards={player.hand} hidden={!isCurrentUser && !winner} />
                ) : !isCurrentUser && actionLabel && !player.isAllIn ? (
                    <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${ACTION_BADGE[actionLabel] ?? 'bg-white/10 text-white/50'}`}>
                        {actionLabel}
                    </span>
                ) : null}
            </div>

            {timerPercentage > 0 && (
                <div
                    className='absolute bottom-0 left-0 h-0.5 bg-yellow-400 transition-all duration-100'
                    style={{ width: `${timerPercentage}%` }}
                />
            )}
        </div>
    );
}
