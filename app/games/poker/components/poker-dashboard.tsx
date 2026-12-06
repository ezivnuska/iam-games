'use client';

import { useEffect } from 'react';
import { useGameState, usePlayers, useViewers } from '@/app/games/poker/lib/providers/poker-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';
import { useNotificationPotSync } from '@/app/games/poker/lib/hooks/use-notification-pot-sync';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import PlayerControls from './player-controls';
import PokerNotificationDisplay from './poker-notification-display';

const ACTION_LABELS: Partial<Record<string, string>> = {
  player_bet: 'Bet',
  player_raise: 'Raised',
  player_call: 'Called',
  player_check: 'Checked',
  player_fold: 'Folded',
  player_all_in: 'All-In',
};

interface PokerDashboardProps {
  showPlayerControls: boolean;
  onActionTaken: () => void;
}

export default function PokerDashboard({
  showPlayerControls,
  onActionTaken,
}: PokerDashboardProps) {
  const { gameId } = useViewers();
  usePokerEventHandler(gameId);
  useNotificationPotSync();

  const { actionTimer } = useGameState();
  const { players } = usePlayers();
  const { currentNotification } = useNotifications();
  const { showPlayerNotification, clearAllPlayerNotifications } = usePlayerNotifications();
  const { user } = useUser();

  const timerPercentage = useActionTimerPercentage(actionTimer ?? undefined);

  // Bridge: sync action/blind notifications to per-player state; clear on stage advance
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
        showPlayerNotification({
          playerId: metadata.playerId,
          message: label,
          timestamp: Date.now(),
        });
      }
    }
    if (metadata?.notificationType === 'stage_advanced') {
      clearAllPlayerNotifications();
    }
  }, [currentNotification?.id]);

  const actingPlayer = actionTimer?.targetPlayerId
    ? players.find(p => p.id === actionTimer.targetPlayerId)
    : null;

  const overlayTypes = ['game_starting', 'winner_determined', 'game_tied'];
  const showNotification = !showPlayerControls &&
    !!currentNotification &&
    currentNotification.type !== 'action' &&
    currentNotification.type !== 'blind' &&
    !overlayTypes.includes(currentNotification.metadata?.notificationType ?? '');
  const showActingPlayerPlaceholder = !showPlayerControls && !showNotification && !!actingPlayer && actingPlayer.id !== user?.id;
  const hasHumanPlayers = players.some(p => !p.isAI);
  const showWaitingForPlayers = !hasHumanPlayers && !showPlayerControls && !showNotification && !showActingPlayerPlaceholder;

  return (
    <div className='relative w-full h-10 bg-gray-900/90 flex items-stretch justify-center overflow-hidden'>
      {showPlayerControls && (
        <PlayerControls onActionTaken={onActionTaken} />
      )}

      {showNotification && (
        <PokerNotificationDisplay notification={currentNotification} />
      )}

      {showActingPlayerPlaceholder && (
        <div className='text-sm text-white/50'>
          Waiting for {actingPlayer.username}...
        </div>
      )}

      {showWaitingForPlayers && (
        <div className='text-sm text-white/30'>
          Waiting for players
        </div>
      )}

      {/* Action timer bar */}
      {timerPercentage > 0 && (
        <div
          className='absolute bottom-0 left-0 h-0.5 bg-yellow-400 transition-all duration-100'
          style={{ width: `${timerPercentage}%` }}
        />
      )}
    </div>
  );
}
