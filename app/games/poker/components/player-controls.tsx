'use client';

import { memo, useState, useEffect, useLayoutEffect, useRef } from 'react';
import { ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/24/outline';
import { usePlayers, useGameState, usePokerActions, useProcessing } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useTimerActionSync } from '@/app/games/poker/lib/hooks/use-timer-action-sync';

interface PlayerControlsProps {
  onActionTaken?: () => void;
}

function PlayerControls({ onActionTaken }: PlayerControlsProps = {}) {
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
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 0 });

  useLayoutEffect(() => {
    const target = selectedAction === 'fold' ? foldRef.current
      : selectedAction === 'all_in' ? allInRef.current
      : betRef.current;
    const container = containerRef.current;
    if (!target || !container) return;
    const tRect = target.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    setPillStyle({ left: tRect.left - cRect.left, width: tRect.width });
  }, [selectedAction, betAmount]);

  const isFoldSelected = selectedAction === 'fold';
  const isAllInSelected = selectedAction === 'all_in';

  return (
    <div id='playerControls' className='flex h-full w-full items-center px-2 gap-2'>

      {/* Selectable area */}
      <div ref={containerRef} className='relative flex flex-1 items-center gap-1'>

        {/* All In */}
        <button
          ref={allInRef}
          onClick={() => setSelectedAction('all_in')}
          disabled={isActionProcessing || isPlayerAllIn || playerChipCount === 0}
          className={`px-4 h-8 rounded text-sm font-medium transition-colors disabled:opacity-40 ${
            isAllInSelected ? 'text-yellow-400' : 'text-white/55 hover:text-white/80'
          }`}
        >
          All In
        </button>

        {/* Bet control */}
        <div
          ref={betRef}
          className='flex items-center'
        >
          <button
            onClick={() => handleBetAmountChange(Math.max(minBetAmount, betAmount - 1))}
            disabled={betAmount <= minBetAmount || isActionProcessing || isPlayerAllIn}
            className='p-1 text-white/50 hover:text-white/80 disabled:opacity-25 transition-colors'
          >
            <ChevronDownIcon className='w-3.5 h-3.5' />
          </button>

          <button
            onClick={() => {
              if (isFoldSelected || isAllInSelected) setSelectedAction(canCheck ? 'check' : hasBetToCall ? 'call' : 'bet');
            }}
            disabled={isActionProcessing}
            className={`px-3 h-8 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-40 ${
              !isFoldSelected && !isAllInSelected ? 'text-blue-300' : 'text-white/55 hover:text-white/80'
            }`}
          >
            {getBetLabel()}
          </button>

          <button
            onClick={() => handleBetAmountChange(Math.min(playerChipCount, betAmount + 1))}
            disabled={betAmount >= playerChipCount || isActionProcessing || isPlayerAllIn}
            className='p-1 text-white/50 hover:text-white/80 disabled:opacity-25 transition-colors'
          >
            <ChevronUpIcon className='w-3.5 h-3.5' />
          </button>
        </div>

        {/* Fold */}
        <button
          ref={foldRef}
          onClick={() => setSelectedAction('fold')}
          disabled={isActionProcessing}
          className={`px-4 h-8 rounded text-sm font-medium transition-colors disabled:opacity-40 ${
            isFoldSelected ? 'text-red-400' : 'text-white/55 hover:text-white/80'
          }`}
        >
          Fold
        </button>

        {/* Sliding pill indicator */}
        <div
          className={`absolute bottom-0 h-0.5 transition-all duration-200 ${
            isFoldSelected ? 'bg-red-500' : isAllInSelected ? 'bg-yellow-400' : 'bg-yellow-400'
          }`}
          style={{ left: pillStyle.left, width: pillStyle.width }}
        />
      </div>

      {/* Go */}
      <button
        onClick={handleGo}
        disabled={isActionProcessing}
        className={`px-5 h-8 rounded text-sm font-semibold transition-colors disabled:opacity-50 ${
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
