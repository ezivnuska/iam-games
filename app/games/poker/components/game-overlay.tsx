'use client';

interface GameOverlayProps {
  message: string | null;
}

export default function GameOverlay({ message }: GameOverlayProps) {
  return (
    <div
      className={`absolute inset-0 z-10 flex items-center justify-center bg-black transition-opacity duration-500 ${
        message ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <span className='text-white text-xl font-semibold text-center px-4'>
        {message}
      </span>
    </div>
  );
}
