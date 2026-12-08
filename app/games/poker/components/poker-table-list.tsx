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
import GameOverlay from './game-overlay';
import { Button } from '@iam/ui';
import { useScreenOrientation } from '@/app/lib/hooks/use-screen-orientation';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';
import { useNotificationPotSync } from '@/app/games/poker/lib/hooks/use-notification-pot-sync';

const ACTION_LABELS: Partial<Record<string, string>> = {
  player_bet: 'Bet',
  player_raise: 'Raised',
  player_call: 'Called',
  player_check: 'Checked',
  player_fold: 'Folded',
  player_all_in: 'All-In',
};

const MAX_SLOTS = 5;

function getBlindPositions(dealerButtonPosition: number, playerCount: number) {
    if (playerCount < 2) return { smallBlindPos: -1, bigBlindPos: -1 };
    const smallBlindPos = playerCount === 2
        ? dealerButtonPosition
        : (dealerButtonPosition + 1) % playerCount;
    const bigBlindPos = playerCount === 2
        ? (dealerButtonPosition + 1) % playerCount
        : (dealerButtonPosition + 2) % playerCount;
    return { smallBlindPos, bigBlindPos };
}

interface PokerTableListProps {
    showPlayerControls: boolean;
    handleActionTaken: () => void;
    actionTriggered: boolean;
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
    actionTriggered,
    showStaleModal,
    handleStaleReset,
    pendingLeaveUserId,
    canJoin,
    onJoin,
    onLeave,
}: PokerTableListProps) {
    const { players } = usePlayers();
    const { locked, currentPlayerIndex, dealerButtonPosition, winner, communalCards } = useGameState();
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
    useNotificationPotSync();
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
            } else if (type === 'blind' && metadata.notificationType === 'blind_posted') {
                label = metadata.blindType === 'small' ? 'SB' : 'BB';
            }
            if (label) {
                showPlayerNotification({ playerId: metadata.playerId, message: label, timestamp: Date.now() });
            }
        }
    }, [currentNotification?.id]);

    const orientation = useScreenOrientation();
    const isLandscape = orientation === 'landscape';

    const isGameStarting = !winner && !locked && currentNotification?.metadata?.notificationType === 'game_starting';

    const overlayMessage = winner
      ? winner.handRank
        ? `${winner.winnerName} wins with ${winner.handRank}!`
        : `${winner.winnerName} wins!`
      : isGameStarting
        ? currentNotification!.message
        : null;

    const countdownDuration = isGameStarting ? currentNotification!.duration : undefined;
    const countdownStart = isGameStarting ? currentNotification!.timestamp : undefined;

    const { smallBlindPos, bigBlindPos } = getBlindPositions(dealerButtonPosition, players.length);

    const slots = Array.from({ length: MAX_SLOTS }, (_, i) => {
        const player = players[i];
        if (!player) return { type: 'empty' as const, slotIndex: i };
        return { type: 'player' as const, slotIndex: i, player };
    });

    const renderSlots = () => {
        let joinPlaced = false;
        return slots.map(slot => {
        if (slot.type === 'empty') {
            if (!locked && canJoin && !joinPlaced) {
                joinPlaced = true;
                return (
                    <button
                        key={`empty-${slot.slotIndex}`}
                        onClick={onJoin}
                        className='flex items-center justify-center h-12 w-full border border-dashed border-gray-600 opacity-60 cursor-pointer text-sm text-white'
                    >
                        Join game
                    </button>
                );
            }
            return null;
        }
        const isCurrentUser = user?.id === slot.player.id;
        return (
            <PlayerRow
                key={slot.player.id}
                player={slot.player}
                index={slot.slotIndex}
                currentPlayerIndex={currentPlayerIndex}
                isCurrentUser={isCurrentUser}
                isDealer={slot.slotIndex === dealerButtonPosition}
                isSmallBlind={slot.slotIndex === smallBlindPos}
                isBigBlind={slot.slotIndex === bigBlindPos}
                actionTriggered={actionTriggered}
                isPendingLeave={pendingLeaveUserId === slot.player.id}
            />
        );
        });
    };

    return (
        <div className={`relative flex flex-1 min-h-0 bg-gray-900 ${isLandscape ? 'flex-row' : 'flex-col'}`}>
            {/* Player list — shrink-wraps content */}
            <div className='flex flex-col flex-none overflow-y-auto'>
                {renderSlots()}
            </div>

            {/* Controls — portrait: between player-list and game-area */}
            {!isLandscape && (
                <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} />
            )}

            {/* Game area — fills remaining space */}
            <div className='relative flex flex-col flex-1 min-h-0 min-w-0'>
                <div className='relative flex flex-1 min-h-0 flex-col items-center justify-center gap-4 bg-green-900 px-4 py-4'>
                    <Pot />
                    <CommunalCards />
                    <GameOverlay message={overlayMessage} winnerCards={winnerCards} countdownDuration={countdownDuration} countdownStart={countdownStart} onLeave={onLeave} />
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
