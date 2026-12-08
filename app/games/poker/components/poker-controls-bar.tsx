'use client';

import { useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import PlayerControls from './player-controls';

interface PokerControlsBarProps {
  showPlayerControls: boolean;
  onActionTaken: () => void;
}

export default function PokerControlsBar({ showPlayerControls, onActionTaken }: PokerControlsBarProps) {
  const { actionTimer } = useGameState();
  const timerPercentage = useActionTimerPercentage(actionTimer ?? undefined);

  if (!showPlayerControls && timerPercentage === 0) return null;

  return (
    <div className='relative w-full h-10 bg-gray-900/90 flex items-stretch justify-center overflow-hidden'>
      {showPlayerControls && (
        <PlayerControls onActionTaken={onActionTaken} />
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
