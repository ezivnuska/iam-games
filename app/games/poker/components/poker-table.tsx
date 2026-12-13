// app/poker/components/poker-table.tsx

'use client';

import { useMemo, useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { PageContent } from '@iam/ui';
import { useSetTitle, useSetScreenLayout, useSetHeaderExtra } from '@/app/lib/providers/title-provider';
import WatcherCount from './watcher-count';
import { usePlayers, useGameState, usePokerActions, useViewers } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser, createGuestUser } from '@/app/lib/providers/user-provider';
import { saveGuestCredentials, loadGuestCredentials, clearGuestCredentials } from '@/app/games/poker/lib/utils/guest-utils';
import { useSocket } from '@/app/lib/providers/socket-provider';
import GuestUsernameModal from './guest-username-modal';
import { SOCKET_EVENTS } from '@/app/lib/socket/events';
import type { PokerNotificationPayload } from '@/app/lib/socket/events';
import type { User } from '@/app/lib/definitions';
import { UserRole } from '@/app/lib/definitions/user';
import { GameStage } from '@/app/games/poker/lib/definitions/poker';
import PokerTableList from './poker-table-list';

export default function PokerTable() {
  useSetTitle('Poker');
  useSetScreenLayout('game');
  const { players } = usePlayers();
  const { stage, locked, currentPlayerIndex, winner, isLoading, canPlayerAct } = useGameState();
  const { gameId } = useViewers();
  const { leaveGame, joinGame, setTurnTimerAction } = usePokerActions();
  const { user, status, setUser } = useUser();
  const { socket, isConnected } = useSocket();
  // Restore guest user from localStorage on page load (for reconnection after refresh)
  const [guestRestorationComplete, setGuestRestorationComplete] = useState(false);

  useEffect(() => {
    if (status !== 'unauthenticated') {
      if (status === 'authenticated') setGuestRestorationComplete(true);
      return;
    }
    if (user) {
      setGuestRestorationComplete(true);
      return;
    }
    const stored = loadGuestCredentials();
    try {
      if (stored) {
        const EXPIRATION_DAYS = 30;
        const isExpired = stored.createdAt
          ? (Date.now() - new Date(stored.createdAt).getTime()) > (EXPIRATION_DAYS * 24 * 60 * 60 * 1000)
          : false;

        if (isExpired) {
          clearGuestCredentials();
          setGuestRestorationComplete(true);
          return;
        }

        const guestUser: User = {
          id: stored.id,
          username: stored.username,
          email: '',
          role: UserRole.User,
          bio: '',
          avatar: null,
          verified: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isGuest: true,
        };
        setUser(guestUser);
      }
      setGuestRestorationComplete(true);
    } catch (e) {
      console.warn('[PokerTable] Failed to restore guest user from localStorage:', e);
      setGuestRestorationComplete(true);
    }
  }, [status, user, setUser]);

  // Listen for stale game reset from server
  const [showStaleModal, setShowStaleModal] = useState(false);

  useEffect(() => {
    if (!socket) return;
    const handleStale = () => setShowStaleModal(true);
    socket.on(SOCKET_EVENTS.POKER_GAME_STALE_RESET, handleStale);
    return () => { socket.off(SOCKET_EVENTS.POKER_GAME_STALE_RESET, handleStale); };
  }, [socket]);

  const handleStaleReset = useCallback(() => window.location.reload(), []);

  const [pendingLeave, setPendingLeave] = useState(false);

  const [actionTriggered, setActionTriggered] = useState(false);

  const userGameInfo = useMemo(() => {
    const currentUserPlayerIndex = players.findIndex(p => p.id === user?.id);
    const isUserInGame = currentUserPlayerIndex !== -1;
    const currentPlayer = players[currentPlayerIndex];
    return {
      isUserInGame,
      currentUserPlayerIndex,
      isUserTurn: currentUserPlayerIndex === currentPlayerIndex && !currentPlayer?.isAI,
    };
  }, [players, user?.id, currentPlayerIndex]);

  const [watcherCount, setWatcherCount] = useState(0);
  const [watcherList, setWatcherList] = useState<Array<{ userId: string; username: string }>>([]);

  const handleLeave = useCallback(() => {
    const userPlayer = players[userGameInfo.currentUserPlayerIndex];
    if (!locked || userPlayer?.folded) {
      leaveGame();
    } else {
      setTurnTimerAction('fold');
      setPendingLeave(true);
    }
  }, [locked, players, userGameInfo, leaveGame, setTurnTimerAction]);

  // Auto-leave once the pending fold has executed
  useEffect(() => {
    if (!pendingLeave) return;
    if (!userGameInfo.isUserInGame) { setPendingLeave(false); return; }
    const userPlayer = players[userGameInfo.currentUserPlayerIndex];
    if (userPlayer?.folded || !locked || !!winner) {
      leaveGame();
      setPendingLeave(false);
    }
  }, [pendingLeave, userGameInfo, players, locked, winner, leaveGame]);

  // Join game (lifted from EmptySlotRow — guest modal lives here now)
  const [showGuestModal, setShowGuestModal] = useState(false);
  const hasOpenSlot = players.length < 5;
  const canJoin = !userGameInfo.isUserInGame && !!gameId && hasOpenSlot && isConnected && (!locked || !!winner);

  const handleJoinClick = useCallback(() => {
    if (!gameId) return;
    const isAuthenticated = status === 'authenticated' || status === 'signing-out';
    if (isAuthenticated) {
      joinGame(gameId);
    } else {
      setShowGuestModal(true);
    }
  }, [gameId, status, joinGame]);

  const handleGuestSubmit = useCallback(async (username: string) => {
    if (!gameId) return;
    const guestUser = createGuestUser();
    guestUser.username = username;
    saveGuestCredentials(guestUser.id, username);
    setUser(guestUser);
    await new Promise(resolve => setTimeout(resolve, 100));
    joinGame(gameId, username);
    setShowGuestModal(false);
  }, [gameId, setUser, joinGame]);


  // Emit poker:watching on mount so the server counts this connection as a viewer
  useEffect(() => {
    if (!socket || !gameId || !isConnected) return;
    socket.emit('poker:watching', { gameId });
    return () => {
      // Only emit when the socket is still connected (intentional unmount / navigation).
      // If the socket is already disconnected, the server's disconnect handler has already
      // removed this socket from the watcher set. Skipping here prevents the buffered
      // stop_watching from arriving after the reconnect's poker:watching and undoing it.
      if (socket.connected) socket.emit('poker:stop_watching', { gameId });
    };
  }, [socket, gameId, isConnected]);

  // Track live watcher count broadcast by the server
  useEffect(() => {
    if (!socket || !gameId) return;
    const handleCount = ({ count, watchers = [] }: { gameId: string; count: number; watchers?: Array<{ userId: string; username: string }> }) => {
      setWatcherCount(count);
      setWatcherList(watchers);
    };
    socket.on(SOCKET_EVENTS.POKER_WATCHER_COUNT, handleCount);
    return () => { socket.off(SOCKET_EVENTS.POKER_WATCHER_COUNT, handleCount); };
  }, [socket, gameId]);

  useEffect(() => {
    setActionTriggered(false);
  }, [currentPlayerIndex, stage]);

  useEffect(() => {
    if (!socket || !user?.id) return;
    const handleTimerAction = (payload: PokerNotificationPayload) => {
      if (payload.timerTriggered && payload.playerId === user.id) setActionTriggered(true);
    };
    socket.on(SOCKET_EVENTS.POKER_NOTIFICATION, handleTimerAction);
    return () => { socket.off(SOCKET_EVENTS.POKER_NOTIFICATION, handleTimerAction); };
  }, [socket, user?.id]);

  const seatedIds = useMemo(() => new Set(players.filter(p => !p.isAI).map(p => p.id)), [players]);
  const displayedWatchers = useMemo(
    () => watcherList.filter(w => !seatedIds.has(w.userId) && w.userId !== user?.id),
    [watcherList, seatedIds, user?.id]
  );
  const watcherCountNode = useMemo(
    () => (
      <WatcherCount
        count={displayedWatchers.length}
        isWatching={!userGameInfo.isUserInGame}
        watchers={displayedWatchers}
      />
    ),
    [displayedWatchers, userGameInfo.isUserInGame]
  );
  useSetHeaderExtra(watcherCountNode);

  const showPlayerControls = locked && canPlayerAct && !actionTriggered && !winner && stage < GameStage.Showdown;
  const handleActionTaken = () => setActionTriggered(true);

  useEffect(() => {
    const prev = document.body.style.overscrollBehavior
    const prevHtml = document.documentElement.style.overscrollBehavior
    document.body.style.overscrollBehavior = 'none'
    document.documentElement.style.overscrollBehavior = 'none'
    let startX = 0, startY = 0
    const onTouchStart = (e: TouchEvent) => { startX = e.touches[0].clientX; startY = e.touches[0].clientY }
    const onTouchMove = (e: TouchEvent) => {
      const dx = e.touches[0].clientX - startX
      const dy = e.touches[0].clientY - startY
      if (Math.abs(dx) > Math.abs(dy) && (startX < 30 || startX > window.innerWidth - 30))
        e.preventDefault()
    }
    document.addEventListener('touchstart', onTouchStart, { passive: true })
    document.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      document.body.style.overscrollBehavior = prev
      document.documentElement.style.overscrollBehavior = prevHtml
      document.removeEventListener('touchstart', onTouchStart)
      document.removeEventListener('touchmove', onTouchMove)
    }
  }, [])

  if (isLoading || !guestRestorationComplete) return null;

  return (
    <PageContent scrollable={false}>
      <PokerTableList
        showPlayerControls={showPlayerControls}
        handleActionTaken={handleActionTaken}
        showStaleModal={showStaleModal}
        handleStaleReset={handleStaleReset}
        pendingLeaveUserId={pendingLeave && user ? user.id : undefined}
        canJoin={canJoin}
        onJoin={handleJoinClick}
        onLeave={userGameInfo.isUserInGame && !pendingLeave ? handleLeave : undefined}
      />
      {showGuestModal && typeof document !== 'undefined' && createPortal(
        <GuestUsernameModal
          isOpen={showGuestModal}
          onClose={() => setShowGuestModal(false)}
          onSubmit={handleGuestSubmit}
          isGameLocked={locked}
        />,
        document.body
      )}
    </PageContent>
  );
}
