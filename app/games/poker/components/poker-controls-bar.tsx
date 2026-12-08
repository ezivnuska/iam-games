'use client';

import PlayerControls from './player-controls';

interface PokerControlsBarProps {
  showPlayerControls: boolean;
  onActionTaken: () => void;
}

export default function PokerControlsBar({ showPlayerControls, onActionTaken }: PokerControlsBarProps) {
  if (!showPlayerControls) return null;

  return (
    <div className='w-full h-10 bg-gray-900/90 flex items-stretch justify-center'>
      <PlayerControls onActionTaken={onActionTaken} />
    </div>
  );
}
