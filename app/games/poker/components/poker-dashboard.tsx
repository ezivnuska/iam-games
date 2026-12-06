'use client';

import { useState, useRef, useEffect } from 'react';
import { useGameState, usePlayers, useViewers } from '@/app/games/poker/lib/providers/poker-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';
import { useNotificationPotSync } from '@/app/games/poker/lib/hooks/use-notification-pot-sync';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import PlayerControls from './player-controls';

const STAGE_NAMES: Record<number, string> = {
  0: 'Pre-Flop',
  1: 'Flop',
  2: 'Turn',
  3: 'River',
  4: 'Showdown',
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

  const { actionTimer, stage, locked } = useGameState();
  const { players } = usePlayers();

  const timerPercentage = useActionTimerPercentage(actionTimer ?? undefined);

  const [flashStageName, setFlashStageName] = useState<string | null>(null);
  const prevStageRef = useRef(stage);
  useEffect(() => {
    if (stage !== prevStageRef.current) {
      prevStageRef.current = stage;
      const name = locked ? (STAGE_NAMES[stage] ?? null) : null;
      if (name) {
        setFlashStageName(name);
        const t = setTimeout(() => setFlashStageName(null), 2000);
        return () => clearTimeout(t);
      }
    }
  }, [stage, locked]);

  const actingPlayer = actionTimer?.targetPlayerId
    ? players.find(p => p.id === actionTimer.targetPlayerId)
    : null;

  const showActingPlayerPlaceholder = !showPlayerControls && actingPlayer && !actingPlayer.isAI;
  const hasHumanPlayers = players.some(p => !p.isAI);
  const showWaitingForPlayers = !hasHumanPlayers && !showPlayerControls && !showActingPlayerPlaceholder;

  return (
    <div className='relative w-full h-10 bg-gray-900/90 flex items-center justify-center overflow-hidden'>
      {showPlayerControls && (
        <PlayerControls onActionTaken={onActionTaken} />
      )}

      {showActingPlayerPlaceholder && (
        <div className='text-sm text-white/50 px-4'>
          Waiting for {actingPlayer.username}...
        </div>
      )}

      {showWaitingForPlayers && (
        <div className='text-sm text-white/30 px-4'>
          Waiting for players
        </div>
      )}

      {/* Stage name flash */}
      <div className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-500 ${flashStageName ? 'opacity-100' : 'opacity-0'}`}>
        <span className='text-sm font-semibold tracking-widest uppercase text-white/70'>
          {flashStageName}
        </span>
      </div>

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
