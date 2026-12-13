'use client';

interface GameCenterDisplayProps {
  canJoin: boolean;
  onJoin: () => void;
  onLeave?: () => void;
}

export default function GameCenterDisplay({ canJoin, onJoin, onLeave }: GameCenterDisplayProps) {
  if (!canJoin && !onLeave) return null;

  return (
    <div className='absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 pointer-events-none'>
      {canJoin && (
        <button
          onClick={onJoin}
          className='poker-join-btn pointer-events-auto px-8 py-3 rounded-full bg-white hover:bg-white/90 text-green-900 text-base font-semibold tracking-wide transition-colors shadow-lg'
        >
          Join game
        </button>
      )}
      {onLeave && (
        <button
          onClick={onLeave}
          className='nm-leave-btn pointer-events-auto text-sm text-white/70 hover:text-white transition-colors px-2 py-1'
        >
          Leave
        </button>
      )}
    </div>
  );
}
