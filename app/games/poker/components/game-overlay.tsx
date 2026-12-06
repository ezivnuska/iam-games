'use client';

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
            key={card.id}
            className={`absolute rounded-lg transition-all ${
              isWinning
                ? 'shadow-[0_0_10px_rgba(250,204,21,0.9)] ring-1 ring-yellow-400'
                : 'opacity-40'
            }`}
            style={{ left: index * STAGGER_X, zIndex: index + 1 }}
          >
            <Card card={card} index={index} size='sm' hidden={false} />
          </div>
        );
      })}
    </div>
  );
}

export default function GameOverlay({ message, winnerCards }: GameOverlayProps) {
  const showCards = !!winnerCards && winnerCards.communal.length > 0 && winnerCards.hole.length > 0;

  return (
    <div
      className={`absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-black transition-opacity duration-500 ${
        message ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <span className='text-white text-lg font-semibold text-center px-4'>
        {message}
      </span>

      {showCards && (
        <div className='flex items-center gap-4'>
          <FannedCards cards={winnerCards.communal} winningIds={winnerCards.winningIds} />
          <div className='w-px h-10 bg-white/20' />
          <FannedCards cards={winnerCards.hole} winningIds={winnerCards.winningIds} />
        </div>
      )}
    </div>
  );
}
