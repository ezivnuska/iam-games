'use client';

import { memo, useState, useEffect, useLayoutEffect, useRef } from 'react';
import { ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/24/outline';
import { usePlayers, useGameState, usePokerActions, useProcessing } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useTimerActionSync } from '@/app/games/poker/lib/hooks/use-timer-action-sync';

interface PlayerControlsProps {
  onActionTaken?: () => void;
  vertical?: boolean;
}

function PlayerControls({ onActionTaken, vertical = false }: PlayerControlsProps = {}) {
  const { players } = usePlayers();
  const { currentBet, actionTimer, currentPlayerIndex, stage, canPlayerAct } = useGameState();
  const { placeBet, fold, setTurnTimerAction, clearTimerOptimistically, playSound } = usePokerActions();
  const { user } = useUser();
  const { isActionProcessing } = useProcessing();

  const hasBetToCall = currentBet !== undefined && currentBet > 0;
  const canCheck = currentBet === undefined || currentBet === 0;

  const isMyTurn = user && players[currentPlayerIndex]?.id === user.id;
  const currentPlayer = isMyTurn ? players[currentPlayerIndex] : null;
  const playerChipCount = currentPlayer?.chipCount ?? 0;
  const isPlayerAllIn = currentPlayer?.isAllIn ?? false;

  const minBetAmount = hasBetToCall ? Math.min(currentBet, playerChipCount) : 0;

  const [selectedAction, setSelectedAction] = useState<'bet' | 'call' | 'raise' | 'fold' | 'check' | 'all_in'>(
    canCheck ? 'check' : hasBetToCall ? 'call' : 'bet'
  );
  const [timerActive, setTimerActive] = useState(false);
  const [betAmount, setBetAmount] = useState(canCheck ? 0 : minBetAmount);

  useEffect(() => {
    if (!timerActive) {
      const amount = canCheck ? 0 : hasBetToCall ? Math.min(currentBet, playerChipCount) : 0;
      setSelectedAction(canCheck ? 'check' : hasBetToCall ? 'call' : 'bet');
      setBetAmount(amount);
    }
  }, [canCheck, hasBetToCall, timerActive, stage, currentBet, playerChipCount]);

  useEffect(() => {
    const amount = canCheck ? 0 : hasBetToCall ? Math.min(currentBet, playerChipCount) : 0;
    setSelectedAction(canCheck ? 'check' : hasBetToCall ? 'call' : 'bet');
    setBetAmount(amount);
  }, [stage, canCheck, hasBetToCall, currentBet, playerChipCount]);

  useEffect(() => {
    setTimerActive(!!(actionTimer && actionTimer.targetPlayerId === user?.id));
  }, [actionTimer, user?.id]);

  useTimerActionSync({ timerActive, selectedAction, betAmount, currentBet, hasBetToCall, setTurnTimerAction });

  const handleBetAmountChange = (newAmount: number) => {
    setBetAmount(newAmount);
    if (newAmount === 0 && canCheck) {
      setSelectedAction('check');
    } else if (hasBetToCall) {
      setSelectedAction(newAmount === currentBet ? 'call' : 'raise');
    } else {
      setSelectedAction('bet');
    }
  };

  const handleUnifiedBetAction = () => {
    onActionTaken?.();
    clearTimerOptimistically();
    let sound: 'check' | 'call' | 'raise' | 'fold' = 'check';
    if (betAmount === 0 && canCheck) sound = 'check';
    else if (hasBetToCall) sound = betAmount === currentBet ? 'call' : 'raise';
    else if (betAmount > 0) sound = 'raise';
    playSound(sound);
    placeBet(betAmount);
  };

  const handleFold = () => {
    onActionTaken?.();
    clearTimerOptimistically();
    playSound('fold');
    fold();
  };

  const handleAllIn = () => {
    onActionTaken?.();
    clearTimerOptimistically();
    playSound('raise');
    placeBet(playerChipCount);
  };

  const handleGo = () => {
    if (selectedAction === 'fold') handleFold();
    else if (selectedAction === 'all_in') handleAllIn();
    else handleUnifiedBetAction();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!canPlayerAct || isActionProcessing) return;
      const min = hasBetToCall ? Math.min(currentBet, playerChipCount) : 0;
      if (e.key === 'ArrowUp' || e.key === '+') {
        e.preventDefault();
        handleBetAmountChange(Math.min(betAmount + 1, playerChipCount));
      } else if (e.key === 'ArrowDown' || e.key === '-') {
        e.preventDefault();
        handleBetAmountChange(Math.max(betAmount - 1, min));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canPlayerAct, isActionProcessing, playerChipCount, hasBetToCall, currentBet, betAmount]);

  const getBetLabel = () => {
    if (betAmount === 0 && canCheck) return 'Check';
    if (hasBetToCall && betAmount === currentBet) return `Call ${betAmount}`;
    if (hasBetToCall && betAmount > currentBet) return `Raise ${betAmount}`;
    if (betAmount > 0) return `Bet ${betAmount}`;
    return 'Check';
  };

  // Sliding pill
  const allInRef = useRef<HTMLButtonElement>(null);
  const foldRef = useRef<HTMLButtonElement>(null);
  const betRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pillStyle, setPillStyle] = useState({ offset: 0, size: 0 });

  useLayoutEffect(() => {
    const target = selectedAction === 'fold' ? foldRef.current
      : selectedAction === 'all_in' ? allInRef.current
      : betRef.current;
    const container = containerRef.current;
    if (!target || !container) return;
    const tRect = target.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    if (vertical) {
      setPillStyle({ offset: tRect.top - cRect.top, size: tRect.height });
    } else {
      setPillStyle({ offset: tRect.left - cRect.left, size: tRect.width });
    }
  }, [selectedAction, betAmount, vertical]);

  const isFoldSelected = selectedAction === 'fold';
  const isAllInSelected = selectedAction === 'all_in';

  return (
    <div id='playerControls' className={`flex ${vertical ? 'flex-col' : 'flex-row'} h-full w-full items-stretch`}>

      {/* Selectable area */}
      <div ref={containerRef} className={`relative flex ${vertical ? 'flex-col' : 'flex-row'} flex-1 items-stretch`}>

        {/* All In */}
        <button
          ref={allInRef}
          onClick={() => setSelectedAction('all_in')}
          disabled={isActionProcessing || isPlayerAllIn || playerChipCount === 0}
          className={`${vertical ? 'flex-1 flex items-center justify-center' : 'px-4 h-full'} rounded text-sm font-medium transition-colors disabled:opacity-40 ${
            isAllInSelected ? 'text-yellow-400' : 'text-white/55 hover:text-white/80'
          }`}
        >
          All In
        </button>

        {/* Bet control */}
        <div
          ref={betRef}
          className={`flex ${vertical ? 'flex-col flex-1 w-full items-center justify-center' : 'h-full items-center'}`}
        >
          <button
            onClick={() => handleBetAmountChange(Math.max(minBetAmount, betAmount - 1))}
            disabled={betAmount <= minBetAmount || isActionProcessing || isPlayerAllIn}
            className={`p-1 text-white/50 hover:text-white/80 disabled:opacity-25 transition-colors ${vertical ? 'order-3' : ''}`}
          >
            <ChevronDownIcon className='w-3.5 h-3.5' />
          </button>

          <button
            onClick={() => {
              if (isFoldSelected || isAllInSelected) setSelectedAction(canCheck ? 'check' : hasBetToCall ? 'call' : 'bet');
            }}
            disabled={isActionProcessing}
            className={`${vertical ? 'order-2 py-2 w-full text-center' : 'flex-1 px-3 h-full'} text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-40 ${
              !isFoldSelected && !isAllInSelected ? 'text-blue-300' : 'text-white/55 hover:text-white/80'
            }`}
          >
            {getBetLabel()}
          </button>

          <button
            onClick={() => handleBetAmountChange(Math.min(playerChipCount, betAmount + 1))}
            disabled={betAmount >= playerChipCount || isActionProcessing || isPlayerAllIn}
            className={`p-1 text-white/50 hover:text-white/80 disabled:opacity-25 transition-colors ${vertical ? 'order-1' : ''}`}
          >
            <ChevronUpIcon className='w-3.5 h-3.5' />
          </button>
        </div>

        {/* Fold */}
        <button
          ref={foldRef}
          onClick={() => setSelectedAction('fold')}
          disabled={isActionProcessing}
          className={`${vertical ? 'flex-1 flex items-center justify-center' : 'px-4 h-full'} rounded text-sm font-medium transition-colors disabled:opacity-40 ${
            isFoldSelected ? 'text-red-400' : 'text-white/55 hover:text-white/80'
          }`}
        >
          Fold
        </button>

        {/* Sliding background indicator */}
        <div
          className={`absolute bg-white/20 transition-all duration-200 pointer-events-none ${
            vertical ? 'left-0 right-0' : 'top-1/2 -translate-y-1/2 h-full'
          }`}
          style={vertical
            ? { top: pillStyle.offset, height: pillStyle.size }
            : { left: pillStyle.offset, width: pillStyle.size }
          }
        />
      </div>

      {/* Go */}
      <button
        onClick={handleGo}
        disabled={isActionProcessing}
        className={`${vertical ? 'w-full py-4 shrink-0' : 'px-5 h-full'} text-sm font-semibold transition-colors disabled:opacity-50 ${
          isFoldSelected
            ? 'bg-red-600 hover:bg-red-700 text-white'
            : 'bg-blue-600 hover:bg-blue-700 text-white'
        }`}
      >
        Go
      </button>
    </div>
  );
}

export default memo(PlayerControls);
