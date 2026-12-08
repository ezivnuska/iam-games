'use client';

import { useMemo } from 'react';
import { usePlayers, useGameState, useViewers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { UserRole } from '@/app/lib/definitions/user';
import { evaluateHand } from '@/app/games/poker/lib/utils/poker';
import CommunalCards from './communal-cards';
import Pot from './pot';
import PokerDashboard from './poker-dashboard';
import PlayerRow from './player-row';
import { StaleGameModal } from './stale-game-modal';
import GameOverlay from './game-overlay';
import { Button } from '@iam/ui';
import { useScreenOrientation } from '@/app/lib/hooks/use-screen-orientation';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';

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
    const hasHumanPlayers = players.some(p => !p.isAI);
    const { gameId } = useViewers();
    const { resetSingleton } = usePokerActions();
    const { user } = useUser();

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
            if (canJoin && !joinPlaced) {
                joinPlaced = true;
                return (
                    <button
                        key={`empty-${slot.slotIndex}`}
                        onClick={onJoin}
                        className='flex items-center justify-center h-12 w-full border border-dashed border-gray-600 opacity-30 cursor-pointer text-sm text-white'
                    >
                        Join game
                    </button>
                );
            }
            return (
                <div
                    key={`empty-${slot.slotIndex}`}
                    className='flex h-12 w-full border border-dashed border-gray-600 opacity-30'
                />
            );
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
            {/* Player list — 40% pre-game, 50% in-game */}
            <div
                className='flex flex-col min-h-0 overflow-y-auto transition-[flex-basis] duration-300 ease-in-out'
                style={{ flexGrow: 1, flexShrink: 1, flexBasis: (hasHumanPlayers || locked) ? '50%' : '40%' }}
            >
                {renderSlots()}
            </div>

            {/* Game area — 60% pre-game, 50% in-game */}
            <div
                className='relative flex flex-col min-h-0 min-w-0 transition-[flex-basis] duration-300 ease-in-out'
                style={{ flexGrow: 1, flexShrink: 1, flexBasis: (hasHumanPlayers || locked) ? '50%' : '60%' }}
            >
                <div className='relative flex flex-1 min-h-0 flex-col items-center justify-center gap-4 bg-green-900 px-4 py-4'>
                    <Pot />
                    <CommunalCards />
                    <GameOverlay message={overlayMessage} winnerCards={winnerCards} countdownDuration={countdownDuration} countdownStart={countdownStart} />
                </div>
                {/* Bottom bar — always visible for timer and stage feedback */}
                <div className='absolute bottom-0 left-0 right-0 z-20'>
                    <PokerDashboard showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} />
                </div>
            </div>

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
