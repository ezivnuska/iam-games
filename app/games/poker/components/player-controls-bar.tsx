'use client';

import PlayerControls from './player-controls';

interface PlayerControlsBarProps {
  showPlayerControls: boolean;
  onActionTaken: () => void;
}

export default function PlayerControlsBar({ showPlayerControls, onActionTaken }: PlayerControlsBarProps) {
  return (
    <div className='h-12 bg-transparent flex items-stretch justify-center rounded-lg px-2'>
      {showPlayerControls && <PlayerControls onActionTaken={onActionTaken} />}
    </div>
  );
}
