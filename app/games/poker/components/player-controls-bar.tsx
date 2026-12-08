'use client';

import { useScreenOrientation } from '@/app/lib/hooks/use-screen-orientation';
import PlayerControls from './player-controls';

interface PlayerControlsBarProps {
  showPlayerControls: boolean;
  onActionTaken: () => void;
}

export default function PlayerControlsBar({ showPlayerControls, onActionTaken }: PlayerControlsBarProps) {
  const orientation = useScreenOrientation();
  const isLandscape = orientation === 'landscape';

  if (!showPlayerControls) return null;

  if (isLandscape) {
    return (
      <div className='flex flex-col w-24 bg-gray-900/90 items-stretch'>
        <PlayerControls onActionTaken={onActionTaken} vertical />
      </div>
    );
  }

  return (
    <div className='w-full h-10 bg-gray-900/90 flex items-stretch justify-center'>
      <PlayerControls onActionTaken={onActionTaken} />
    </div>
  );
}
