'use client';

import { useState, useEffect } from 'react';
import type { Card as CardType } from '@/app/games/poker/lib/definitions/poker';
import Card from './card';

const cardKey = (c: CardType) => `${c.type}-${c.suit}`;

interface WinnerCards {
  communal: CardType[];
  hole: CardType[];
  winningIds: Set<string>;
}

interface GameOverlayProps {
  message: string | null;
  winnerCards?: WinnerCards;
  countdownDuration?: number; // ms
  countdownStart?: number;    // ms timestamp
  onLeave?: () => void;
}

const STAGGER_X = 22;

function FannedCards({ cards, winningIds }: { cards: CardType[]; winningIds: Set<string> }) {
  const containerWidth = STAGGER_X * (cards.length - 1) + 36;

  return (
    <div className='relative h-[54px]' style={{ width: containerWidth }}>
      {cards.map((card, index) => {
        const isWinning = winningIds.has(cardKey(card));
        return (
          <div
            key={cardKey(card)}
            className={`absolute rounded-lg transition-all ${
              isWinning
                ? 'shadow-[0_0_10px_rgba(250,204,21,0.9)] ring-1 ring-yellow-400'
                : 'opacity-40'
            }`}
            style={{ left: index * STAGGER_X, zIndex: index + 1 }}
          >
            <Card card={card} size='sm' hidden={false} />
          </div>
        );
      })}
    </div>
  );
}

export default function GameOverlay({ message, winnerCards, countdownDuration, countdownStart, onLeave }: GameOverlayProps) {
  // Keep the last non-null values so content stays visible during the 500ms opacity fade-out
  const [displayedMessage, setDisplayedMessage] = useState<string | null>(message);
  const [displayedCountdownDuration, setDisplayedCountdownDuration] = useState<number | undefined>(countdownDuration);
  const [displayedCountdownStart, setDisplayedCountdownStart] = useState<number | undefined>(countdownStart);
  useEffect(() => {
    if (message !== null) {
      setDisplayedMessage(message);
      setDisplayedCountdownDuration(countdownDuration);
      setDisplayedCountdownStart(countdownStart);
    }
  }, [message, countdownDuration, countdownStart]);

  const showCards = !!winnerCards && winnerCards.communal.length > 0 && winnerCards.hole.length > 0;

  const [barPercent, setBarPercent] = useState(100);
  useEffect(() => {
    if (!displayedCountdownDuration || !displayedCountdownStart) {
      setBarPercent(100);
      return;
    }
    const tick = () => {
      const elapsed = Date.now() - displayedCountdownStart;
      setBarPercent(Math.max(0, 100 - (elapsed / displayedCountdownDuration) * 100));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [displayedCountdownDuration, displayedCountdownStart]);

  return (
    <div
      className={`absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-black transition-opacity duration-500 ${
        message ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <span className='text-white text-lg font-semibold text-center px-4'>
        {displayedMessage}
      </span>

      {displayedCountdownDuration && (
        <div className='w-32 h-1 rounded-full bg-white/15 overflow-hidden'>
          <div
            className='h-full bg-white/60 rounded-full'
            style={{ width: `${barPercent}%` }}
          />
        </div>
      )}

      {showCards && (
        <div className='flex items-center gap-4'>
          <FannedCards cards={winnerCards.communal} winningIds={winnerCards.winningIds} />
          <div className='w-px h-10 bg-white/20' />
          <FannedCards cards={winnerCards.hole} winningIds={winnerCards.winningIds} />
        </div>
      )}

      {onLeave && (
        <button
          onClick={onLeave}
          className='text-sm text-white/70 hover:text-white transition-colors px-2 py-1'
        >
          Leave
        </button>
      )}
    </div>
  );
}
