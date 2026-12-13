'use client';

import { useMemo, useEffect } from 'react';
import { usePlayers, useGameState, useViewers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { evaluateHand } from '@/app/games/poker/lib/utils/poker';
import CommunalCards from './communal-cards';
import Hand from './player-hand';
import Pot from './pot';
import PlayerControlsBar from './player-controls-bar';
import PlayerRow from './player-row';
import { StaleGameModal } from './stale-game-modal';
import GameCenterDisplay from './game-center-display';
import StagePill from './stage-pill';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';

const ACTION_LABELS: Partial<Record<string, string>> = {
  player_bet: 'Bet',
  player_raise: 'Raised',
  player_call: 'Called',
  player_check: 'Checked',
  player_fold: 'Folded',
  player_all_in: 'All-In',
};

const ACTION_BADGE: Record<string, string> = {
  'Bet':     'bg-orange-500/20 text-orange-300',
  'Raised':  'bg-orange-500/20 text-orange-300',
  'Called':  'bg-blue-500/20 text-blue-300',
  'Checked': 'bg-green-500/20 text-green-300',
  'Folded':  'bg-red-500/20 text-red-400',
  'All-In':  'bg-red-500/20 text-red-300',
};

const MAX_SLOTS = 5;


interface PokerTableListProps {
    showPlayerControls: boolean;
    handleActionTaken: () => void;
    showStaleModal: boolean;
    handleStaleReset: () => void;
    canJoin: boolean;
    onJoin: () => void;
    onLeave?: () => void;
    theme?: 'default' | 'neumorph';
}

export default function PokerTableList({
    showPlayerControls,
    handleActionTaken,
    showStaleModal,
    handleStaleReset,
    canJoin,
    onJoin,
    onLeave,
    theme,
}: PokerTableListProps) {
    const { players } = usePlayers();
    const { stage, locked, currentPlayerIndex, dealerButtonPosition, winner, communalCards, actionTimer } = useGameState();
    const { currentNotification } = useNotifications();

    const winnerCards = useMemo(() => {
        if (!winner || winner.isTie || communalCards.length === 0) return undefined;
        const winnerPlayer = players.find(p => p.id === winner.winnerId);
        if (!winnerPlayer || winnerPlayer.hand.length === 0) return undefined;
        const bestHand = evaluateHand([...winnerPlayer.hand, ...communalCards]);
        const winningIds = new Set(bestHand.cards.map(c => `${c.type}-${c.suit}`));
        return { communal: communalCards, hole: winnerPlayer.hand, winningIds };
    }, [winner, players, communalCards]);
    const { gameId } = useViewers();
    usePokerEventHandler(gameId);
    const { user } = useUser();
    const timerPercentage = useActionTimerPercentage(actionTimer ?? undefined, user?.id);
    const { showPlayerNotification, getPlayerNotification } = usePlayerNotifications();

    // Bridge: sync action/blind notifications to per-player state
    useEffect(() => {
        if (!currentNotification) return;
        const { type, metadata } = currentNotification;
        if (metadata?.playerId) {
            let label: string | undefined;
            if (type === 'action') {
                label = ACTION_LABELS[metadata.notificationType];
            }
            if (label) {
                showPlayerNotification({ playerId: metadata.playerId, message: label, timestamp: Date.now() });
            }
        }
    }, [currentNotification?.id, showPlayerNotification]);

    const isCountingDown = !winner && !locked && (
      currentNotification?.metadata?.notificationType === 'game_starting' ||
      currentNotification?.metadata?.notificationType === 'waiting_for_humans'
    );

    const overlayMessage = winner
      ? winner.handRank
        ? `${winner.winnerName} wins with ${winner.handRank}!`
        : `${winner.winnerName} wins!`
      : isCountingDown
        ? currentNotification!.message
        : null;

    const countdownDuration = isCountingDown ? currentNotification!.duration : undefined;
    const countdownStart = isCountingDown ? currentNotification!.timestamp : undefined;

    const blindPostingPlayerId = currentNotification?.metadata?.notificationType === 'blind_posted'
      ? currentNotification.metadata.playerId
      : undefined;

    const slots = Array.from({ length: MAX_SLOTS }, (_, i) => {
        const player = players[i];
        if (!player) return { type: 'empty' as const, slotIndex: i };
        return { type: 'player' as const, slotIndex: i, player };
    });

    const hasHumanPlayers = players.some(p => !p.isAI);

    const currentUserPlayer = user ? players.find(p => p.id === user.id) : undefined;
    const winnerPlayer = winner ? players.find(p => p.id === winner.winnerId) : undefined;
    const showUserHand = !!currentUserPlayer && currentUserPlayer.hand.length > 0 && !currentUserPlayer.folded;
    const showWinnerHand = !!winnerPlayer && winnerPlayer.hand.length > 0 && winnerPlayer.id !== user?.id;

    const renderSlots = (vertical: boolean) => slots.map(slot => {
        if (slot.type === 'empty') return null;
        if (slot.player.isAI && !locked && !hasHumanPlayers) return null;
        const isCurrentUser = user?.id === slot.player.id;
        const actionLabel = isCurrentUser || slot.player.isAllIn
            ? undefined
            : getPlayerNotification(slot.player.id)?.message;
        return (
            <div key={slot.player.id} className='flex flex-col items-center'>
                <PlayerRow
                    player={slot.player}
                    index={slot.slotIndex}
                    currentPlayerIndex={currentPlayerIndex}
                    isCurrentUser={isCurrentUser}
                    isDealer={slot.slotIndex === dealerButtonPosition}
                    isPendingLeave={false}
                    isBlindPosting={blindPostingPlayerId === slot.player.id}
                    vertical={vertical}
                />
                <div className='h-5 flex items-center justify-center'>
                    {actionLabel && (
                        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${ACTION_BADGE[actionLabel] ?? 'bg-white/10 text-white/50'}`}>
                            {actionLabel}
                        </span>
                    )}
                </div>
            </div>
        );
    });

    return (
        <div
            data-poker-theme={theme === 'neumorph' ? 'neumorph' : undefined}
            className='relative flex flex-col flex-1 min-h-0'
        >
            {/* Player list */}
            {(hasHumanPlayers || locked) && players.length > 0 && (
                <div className='relative flex-none m-2'>
                    <div className='flex flex-row overflow-x-auto overflow-y-hidden rounded-lg gap-2 p-0.5'>
                        {renderSlots(true)}
                    </div>
                    {timerPercentage > 0 && (
                        <div
                            className='absolute bottom-0 left-0 h-0.5 bg-yellow-400 transition-all duration-100'
                            style={{ width: `${timerPercentage}%` }}
                        />
                    )}
                </div>
            )}

            {/* Game area */}
            <div className='relative flex flex-1 min-h-0 flex-col items-center justify-center gap-4 px-4 py-4'>
                {showUserHand && (
                    <div className='absolute left-2 top-2 z-10'>
                        <Hand cards={currentUserPlayer!.hand} hidden={false} />
                    </div>
                )}
                {showWinnerHand && (
                    <div className='absolute right-2 top-2 z-10'>
                        <Hand cards={winnerPlayer!.hand} hidden={false} />
                    </div>
                )}
                <StagePill stage={stage} />
                <Pot />
                {/* Controls strip */}
                <div className='w-full flex items-center justify-center shrink-0'>
                    {!canJoin && (
                        <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} />
                    )}
                </div>
                {!winner && <CommunalCards />}
                <GameCenterDisplay
                    canJoin={canJoin}
                    onJoin={onJoin}
                    message={overlayMessage}
                    winnerCards={winnerCards}
                    countdownDuration={countdownDuration}
                    countdownStart={countdownStart}
                    onLeave={onLeave}
                />
            </div>

            {showStaleModal && <StaleGameModal onResetTriggered={handleStaleReset} />}
        </div>
    );
}
