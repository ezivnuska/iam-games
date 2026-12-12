'use client';

import { useGameState, usePlayers } from '@/app/games/poker/lib/providers/poker-provider';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { formatNotificationMessage } from '@/app/games/poker/lib/utils/notification-formatter';
import { ActionHistoryType } from '@/app/games/poker/lib/definitions/action-history';
import type { SerializedGameActionHistory } from '@/app/games/poker/lib/definitions/action-history';

const PLAYER_ACTION_TYPES = new Set([
  'player_bet', 'player_raise', 'player_call', 'player_check', 'player_fold', 'player_all_in',
]);

const DISPLAYABLE = new Set<ActionHistoryType>([
  ActionHistoryType.PLAYER_BET,
  ActionHistoryType.PLAYER_RAISE,
  ActionHistoryType.PLAYER_CALL,
  ActionHistoryType.PLAYER_FOLD,
  ActionHistoryType.PLAYER_ALL_IN,
  ActionHistoryType.PLAYER_JOINED,
  ActionHistoryType.PLAYER_LEFT,
]);

function formatAction(a: SerializedGameActionHistory): string {
  const name = a.playerName ?? 'Player';
  switch (a.actionType) {
    case ActionHistoryType.PLAYER_BET:
      if (a.isBlind) return `${name} posted ${a.blindType === 'small' ? 'small' : 'big'} blind`;
      return a.chipAmount === 0 ? `${name} checked` : `${name} bet $${a.chipAmount}`;
    case ActionHistoryType.PLAYER_RAISE:  return `${name} raised to $${a.chipAmount}`;
    case ActionHistoryType.PLAYER_CALL:   return `${name} called`;
    case ActionHistoryType.PLAYER_FOLD:   return `${name} folded`;
    case ActionHistoryType.PLAYER_ALL_IN: return `${name} went all-in!`;
    case ActionHistoryType.PLAYER_JOINED: return `${name} joined`;
    case ActionHistoryType.PLAYER_LEFT:   return `${name} left`;
    default: return '';
  }
}

export default function TableStatusLine() {
  const { locked, currentPlayerIndex, actionHistory, winner } = useGameState();
  const { players } = usePlayers();
  const { currentNotification } = useNotifications();

  if (winner) return null;

  const actionNotificationType = currentNotification?.metadata?.notificationType;
  if (actionNotificationType && PLAYER_ACTION_TYPES.has(actionNotificationType)) {
    return (
      <div className='flex items-center justify-center w-full h-full'>
        <span className='text-sm text-white/60 select-none'>
          {formatNotificationMessage(currentNotification!.metadata)}
        </span>
      </div>
    );
  }

  if (locked && currentPlayerIndex >= 0) {
    const cp = players[currentPlayerIndex];
    if (cp) {
      return (
        <div className='flex items-center justify-center w-full h-full'>
          <span className='text-sm text-white/60 select-none'>
            Waiting for {cp.username}...
          </span>
        </div>
      );
    }
  }

  const history = actionHistory as SerializedGameActionHistory[];
  const last = [...history].reverse().find(a => DISPLAYABLE.has(a.actionType));
  if (!last) return null;
  const text = formatAction(last);
  if (!text) return null;

  return (
    <div className='flex items-center justify-center w-full h-full'>
      <span className='text-sm text-white/60 select-none'>{text}</span>
    </div>
  );
}
