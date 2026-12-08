'use client';

import { useScreenOrientation } from '@/app/lib/hooks/use-screen-orientation';
import PlayerControls from './player-controls';
import TableStatusLine from './table-status-line';

interface PlayerControlsBarProps {
  showPlayerControls: boolean;
  onActionTaken: () => void;
}

export default function PlayerControlsBar({ showPlayerControls, onActionTaken }: PlayerControlsBarProps) {
  const orientation = useScreenOrientation();
  const isLandscape = orientation === 'landscape';

  if (isLandscape) {
    return (
      <div className='flex flex-col w-[10vw] bg-transparent items-stretch rounded-lg m-2'>
        {showPlayerControls && <PlayerControls onActionTaken={onActionTaken} vertical />}
      </div>
    );
  }

  return (
    <div className='w-full h-12 bg-transparent flex items-stretch justify-center rounded-lg my-2 px-2'>
      {showPlayerControls ? <PlayerControls onActionTaken={onActionTaken} /> : <TableStatusLine />}
    </div>
  );
}
