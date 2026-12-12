'use client';

import { useMemo, useEffect } from 'react';
import { usePlayers, useGameState, useViewers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { UserRole } from '@/app/lib/definitions/user';
import { evaluateHand } from '@/app/games/poker/lib/utils/poker';
import CommunalCards from './communal-cards';
import Pot from './pot';
import PlayerControlsBar from './player-controls-bar';
import PlayerRow from './player-row';
import { StaleGameModal } from './stale-game-modal';
import GameCenterDisplay from './game-center-display';
import StagePill from './stage-pill';
import { Button } from '@iam/ui';
import { useScreenOrientation } from '@/app/lib/hooks/use-screen-orientation';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';

const ACTION_LABELS: Partial<Record<string, string>> = {
  player_bet: 'Bet',
  player_raise: 'Raised',
  player_call: 'Called',
  player_check: 'Checked',
  player_fold: 'Folded',
  player_all_in: 'All-In',
};

const MAX_SLOTS = 5;


interface PokerTableListProps {
    showPlayerControls: boolean;
    handleActionTaken: () => void;
    showStaleModal: boolean;
    handleStaleReset: () => void;
    pendingLeaveUserId?: string;
    canJoin: boolean;
    onJoin: () => void;
    onLeave?: () => void;
}

export default function PokerTableList({
    showPlayerControls,
    handleActionTaken,
    showStaleModal,
    handleStaleReset,
    pendingLeaveUserId,
    canJoin,
    onJoin,
    onLeave,
}: PokerTableListProps) {
    const { players } = usePlayers();
    const { stage, locked, currentPlayerIndex, dealerButtonPosition, winner, communalCards } = useGameState();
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
    const { resetSingleton } = usePokerActions();
    const { user } = useUser();
    const { showPlayerNotification } = usePlayerNotifications();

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

    const orientation = useScreenOrientation();
    const isLandscape = orientation === 'landscape';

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

    const renderSlots = () => slots.map(slot => {
        if (slot.type === 'empty') return null;
        if (slot.player.isAI && !locked) return null;
        const isCurrentUser = user?.id === slot.player.id;
        return (
            <PlayerRow
                key={slot.player.id}
                player={slot.player}
                index={slot.slotIndex}
                currentPlayerIndex={currentPlayerIndex}
                isCurrentUser={isCurrentUser}
                isDealer={slot.slotIndex === dealerButtonPosition}
                isPendingLeave={pendingLeaveUserId === slot.player.id}
                isBlindPosting={blindPostingPlayerId === slot.player.id}
            />
        );
    });

    return (
        <div className={`relative flex flex-1 min-h-0 bg-green-900 ${isLandscape ? 'flex-row' : 'flex-col'}`}>
            {/* Player list — only rendered when there are visible players */}
            {players.some(p => !(p.isAI && !locked)) && (
                <div className='flex flex-col flex-none overflow-y-auto overflow-x-hidden m-2 rounded-lg gap-2 p-0.5'>
                    {renderSlots()}
                </div>
            )}

            {/* Controls — portrait: between player-list and game-area; hidden when user hasn't joined */}
            {!isLandscape && !canJoin && (
                <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} />
            )}

            {/* Game area — fills remaining space */}
            <div className='relative flex flex-col flex-1 min-h-0 min-w-0'>
                <div className='relative flex flex-1 min-h-0 flex-col items-center justify-center gap-4 bg-green-900 px-4 py-4'>
                    <StagePill stage={stage} />
                    <Pot />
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
            </div>

            {/* Controls — landscape: right of game-area */}
            {isLandscape && (
                <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} />
            )}

            {gameId && user?.role === UserRole.Admin && (
                <Button
                    onClick={resetSingleton}
                    size='sm'
                    className='cursor-pointer bg-red-600 hover:bg-red-700 text-white absolute bottom-14 right-1 z-[9999]'
                >
                    X
                </Button>
            )}

            {showStaleModal && <StaleGameModal onResetTriggered={handleStaleReset} />}
        </div>
    );
}
