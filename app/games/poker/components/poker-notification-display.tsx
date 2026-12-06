// app/poker/components/poker-notification-display.tsx
'use client';

import { useState, useEffect } from 'react';
import { type Notification } from '@/app/games/poker/lib/providers/notification-provider';

interface PokerNotificationDisplayProps {
  notification: Notification | null;
}

function GameStartingDisplay({ notification }: { notification: Notification }) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.ceil((notification.timestamp + notification.duration - Date.now()) / 1000))
  );

  useEffect(() => {
    const id = setInterval(() => {
      setRemaining(Math.max(0, Math.ceil((notification.timestamp + notification.duration - Date.now()) / 1000)));
    }, 100);
    return () => clearInterval(id);
  }, [notification.timestamp, notification.duration]);

  return (
    <div className='flex items-center gap-2'>
      <span className='text-white'>{notification.message}</span>
      <span className='text-white/50 tabular-nums text-xs'>{remaining}s</span>
    </div>
  );
}

export default function PokerNotificationDisplay({ notification }: PokerNotificationDisplayProps) {
  if (!notification) return null;

  if (notification.metadata?.notificationType === 'game_starting') {
    return <GameStartingDisplay notification={notification} />;
  }

  return (
    <div className='flex items-center justify-center h-full'>
      <span className='text-white'>{notification.message}</span>
    </div>
  );
}
