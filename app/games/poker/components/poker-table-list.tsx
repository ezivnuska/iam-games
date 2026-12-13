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

    const hasHumanPlayers = players.some(p => !p.isAI);

    const currentUserPlayer = user ? players.find(p => p.id === user.id) : undefined;
    const winnerPlayer = winner ? players.find(p => p.id === winner.winnerId) : undefined;
    const showUserHand = !!currentUserPlayer && currentUserPlayer.hand.length > 0 && !currentUserPlayer.folded;
    const showWinnerHand = !!winnerPlayer && winnerPlayer.hand.length > 0 && winnerPlayer.id !== user?.id;

    const renderSlots = (vertical: boolean) => slots.map(slot => {
        if (slot.type === 'empty') return null;
        if (slot.player.isAI && !locked && !hasHumanPlayers) return null;
        const isCurrentUser = user?.id === slot.player.id;
        return (
            <PlayerRow
                key={slot.player.id}
                player={slot.player}
                index={slot.slotIndex}
                currentPlayerIndex={currentPlayerIndex}
                isCurrentUser={isCurrentUser}
                isDealer={slot.slotIndex === dealerButtonPosition}
                isPendingLeave={false}
                isBlindPosting={blindPostingPlayerId === slot.player.id}
                vertical={vertical}
            />
        );
    });

    return (
        <div
            data-poker-theme={theme === 'neumorph' ? 'neumorph' : undefined}
            className='relative flex flex-col flex-1 min-h-0 bg-green-900'
        >
            {/* Player list */}
            {(hasHumanPlayers || locked) && players.length > 0 && (
                <div className={`flex flex-none m-2 rounded-lg gap-2 p-0.5 ${
                    isLandscape
                        ? 'flex-row overflow-x-auto overflow-y-hidden'
                        : 'flex-col overflow-y-auto overflow-x-hidden'
                }`}>
                    {renderSlots(isLandscape)}
                </div>
            )}

            {/* Portrait controls — between player-list and game-area */}
            {!isLandscape && !canJoin && (
                <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} />
            )}

            {/* Inner row: game area + landscape controls */}
            <div className={`relative flex flex-1 min-h-0 ${isLandscape ? 'flex-row' : 'flex-col'}`}>
                <div className='relative flex flex-col flex-1 min-h-0 min-w-0'>
                    <div className='relative flex flex-1 min-h-0 flex-col items-center justify-center gap-4 bg-green-900 px-4 py-4'>
                        {showUserHand && (
                            <div className='absolute top-2 left-2 z-10'>
                                <Hand cards={currentUserPlayer!.hand} hidden={false} />
                            </div>
                        )}
                        {showWinnerHand && (
                            <div className='absolute top-2 right-2 z-10'>
                                <Hand cards={winnerPlayer!.hand} hidden={false} />
                            </div>
                        )}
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

                {/* Landscape controls — right of game-area */}
                {isLandscape && (
                    <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} />
                )}
            </div>

            {showStaleModal && <StaleGameModal onResetTriggered={handleStaleReset} />}
        </div>
    );
}
