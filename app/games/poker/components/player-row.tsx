'use client';

import clsx from 'clsx';
import { UserAvatar } from '@iam/ui';
import Hand from './player-hand';
import PlayerConnectionStatus from './player-connection-status';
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
    isSmallBlind: boolean;
    isBigBlind: boolean;
    actionTriggered: boolean;
    isPendingLeave?: boolean;
}

const ACTION_BADGE: Record<string, string> = {
    'Bet':     'bg-orange-500/20 text-orange-300',
    'Raised':  'bg-orange-500/20 text-orange-300',
    'Called':  'bg-blue-500/20 text-blue-300',
    'Checked': 'bg-green-500/20 text-green-300',
    'Folded':  'bg-red-500/20 text-red-400',
    'All-In':  'bg-red-500/20 text-red-300',
    'SB':      'bg-blue-500/20 text-blue-300',
    'BB':      'bg-red-500/20 text-red-300',
};

export default function PlayerRow({
    player,
    index,
    currentPlayerIndex,
    isCurrentUser,
    isDealer,
    isSmallBlind,
    isBigBlind,
    actionTriggered,
    isPendingLeave,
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
            'relative flex items-center gap-3 px-3 py-2 overflow-hidden transition-all duration-300',
            {
                'opacity-50': player.isAway || player.folded || isPendingLeave,
                'bg-green-400 shadow-[0_0_16px_rgba(74,222,128,0.65)]': isActive,
                'bg-black/30': !isActive,
                'ring-2 ring-yellow-400': isWinner,
            }
        )}>

            {/* Avatar */}
            <div className='w-8 h-8 shrink-0'>
                <UserAvatar username={player.username} isAI={player.isAI} />
            </div>

            {/* Username + badges */}
            <div className='flex flex-col min-w-0 flex-1'>
                <div className='flex items-center gap-1.5 flex-wrap'>
                    <span className={`text-base font-medium truncate ${isActive ? 'text-gray-900' : 'text-white'}`}>{player.username}</span>
                    {isDealer && locked && !winner && (
                        <span className='flex items-center justify-center w-4 h-4 rounded-full bg-yellow-500 text-black text-[10px] font-bold shrink-0'>D</span>
                    )}
                    {isSmallBlind && locked && !winner && (
                        <span className='flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white text-[10px] font-bold shrink-0'>S</span>
                    )}
                    {isBigBlind && locked && !winner && (
                        <span className='flex items-center justify-center w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold shrink-0'>B</span>
                    )}
                    <PlayerConnectionStatus playerId={player.id} lastHeartbeat={player.lastHeartbeat} isCurrentPlayer={isCurrentPlayer} />
                    {isPendingLeave && (
                        <span className='text-[10px] text-orange-400 italic'>Leaving</span>
                    )}
                </div>
                <div className='flex items-center gap-1'>
                    {player.isAllIn && !winner ? (
                        <span className='text-white px-1 py-0.5 bg-red-500 rounded text-xs font-bold'>ALL-IN</span>
                    ) : (
                        <span className={`text-sm ${isActive ? 'text-gray-700' : 'text-gray-400'}`}>{player.chipCount}</span>
                    )}
                    {actionLabel && !player.isAllIn && (
                        <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${ACTION_BADGE[actionLabel] ?? 'bg-white/10 text-white/50'}`}>
                            {actionLabel}
                        </span>
                    )}
                </div>
            </div>

            {/* Hand */}
            {player.hand.length > 0 && !player.folded && (
                <div className='shrink-0'>
                    <Hand cards={player.hand} hidden={!(isCurrentUser || !!winner)} />
                </div>
            )}

            {timerPercentage > 0 && (
                <div
                    className='absolute bottom-0 left-0 h-0.5 bg-yellow-400 transition-all duration-100'
                    style={{ width: `${timerPercentage}%` }}
                />
            )}
        </div>
    );
}
