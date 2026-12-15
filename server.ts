// server.ts — Custom Next.js server with Socket.IO support.
// Run via: tsx server.ts

import { loadEnv } from '@iam/server-utils'
loadEnv()

import { createServer } from 'http'
import { parse } from 'url'
import next from 'next'
import { Server, Socket } from 'socket.io'
import { jwtVerify } from 'jose'
import { createOnlineTracker } from '@iam/server-utils'

interface SocketData {
  userId: string
  username?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AppSocket = Socket<Record<string, any>, Record<string, any>, Record<string, any>, SocketData>

const dev = process.env.NODE_ENV !== 'production'
const hostname = 'localhost'
const port = parseInt(process.env.PORT || '3000', 10)

const app = next({ dev, hostname, port })
const handle = app.getRequestHandler()

const getJwtSecret = () => {
  if (!process.env.GAMES_TOKEN_SECRET) throw new Error('GAMES_TOKEN_SECRET is not set')
  return new TextEncoder().encode(process.env.GAMES_TOKEN_SECRET)
}

function makeSignalBridge(emitUrl: string) {
  const secret = process.env.INTERNAL_SECRET
  if (!secret) throw new Error('[server] INTERNAL_SECRET is not configured')
  const headers = { 'Content-Type': 'application/json', 'x-internal-secret': secret }
  return async (signal: string, body: Record<string, unknown> = {}) => {
    const res = await fetch(emitUrl, {
      method: 'POST', headers,
      body: JSON.stringify({ signal, ...body }),
    })
    return { ok: res.ok, data: await res.json() as Record<string, unknown> }
  }
}

function registerPokerHandlers(
  socket: AppSocket,
  postSignal: ReturnType<typeof makeSignalBridge>,
  watchersByGame: Map<string, Set<string>>,
  getWatcherList: (gameId: string) => Array<{ userId: string; username: string }>,
  io: Server,
) {
  socket.on('poker:join_game', async ({ gameId, username }: { gameId: string; username?: string }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:join_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:join_game', { gameId, userId: socket.data.userId, username: username || 'Guest' })
      if (!ok) socket.emit('poker:join_error', { error: data.error })
      else socket.emit('poker:join_success', { gameState: data.gameState, userId: data.userId, username: data.username })
    } catch (err) {
      socket.emit('poker:join_error', { error: err instanceof Error ? err.message : 'Failed to join' })
    }
  })

  socket.on('poker:leave_game', async ({ gameId }: { gameId: string }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:leave_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:leave_game', { gameId, userId: socket.data.userId })
      if (!ok) socket.emit('poker:leave_error', { error: data.error })
      else socket.emit('poker:leave_success', { gameState: data.gameState })
    } catch (err) {
      socket.emit('poker:leave_error', { error: err instanceof Error ? err.message : 'Failed to leave' })
    }
  })

  socket.on('poker:ready_for_next_turn', async ({ gameId }: { gameId: string }) => {
    try {
      await postSignal('poker:ready_for_next_turn', { gameId, userId: socket.data.userId })
    } catch (err) {
      console.warn('[Socket] poker:ready_for_next_turn failed:', err instanceof Error ? err.message : err)
    }
  })

  socket.on('poker:bet', async ({ gameId, chipCount }: { gameId: string; chipCount: number }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:bet_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:bet', { gameId, userId: socket.data.userId, chipCount })
      if (!ok) socket.emit('poker:bet_error', { error: data.error })
      else socket.emit('poker:bet_success', { success: true })
    } catch (err) {
      socket.emit('poker:bet_error', { error: err instanceof Error ? err.message : 'Failed to bet' })
    }
  })

  socket.on('poker:fold', async ({ gameId }: { gameId: string }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:fold_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:fold', { gameId, userId: socket.data.userId })
      if (!ok) socket.emit('poker:fold_error', { error: data.error })
      else socket.emit('poker:fold_success', { success: true })
    } catch (err) {
      socket.emit('poker:fold_error', { error: err instanceof Error ? err.message : 'Failed to fold' })
    }
  })

  socket.on('poker:set_timer_action', async ({ gameId, timerAction, betAmount }: { gameId: string; timerAction: string; betAmount?: number }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:timer_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:set_timer_action', { gameId, userId: socket.data.userId, timerAction, betAmount })
      if (!ok) socket.emit('poker:timer_error', { error: data.error })
      else socket.emit('poker:timer_success', { success: true })
    } catch (err) {
      socket.emit('poker:timer_error', { error: err instanceof Error ? err.message : 'Failed to set timer action' })
    }
  })

  socket.on('poker:set_presence', async ({ gameId, isAway }: { gameId: string; isAway: boolean }) => {
    try {
      if (!socket.data.userId) return
      await postSignal('poker:set_presence', { gameId, userId: socket.data.userId, isAway })
    } catch (err) {
      console.warn('[Socket] poker:set_presence failed:', err instanceof Error ? err.message : err)
    }
  })

  socket.on('poker:winner_notification_complete', async ({ gameId }: { gameId: string }) => {
    try {
      await postSignal('poker:winner_notification_complete', { gameId, userId: socket.data.userId })
    } catch (err) {
      console.warn('[Socket] poker:winner_notification_complete failed:', err instanceof Error ? err.message : err)
    }
  })

  socket.on('poker:watching', ({ gameId }: { gameId: string }) => {
    if (!gameId) return
    if (!watchersByGame.has(gameId)) watchersByGame.set(gameId, new Set())
    watchersByGame.get(gameId)!.add(socket.id)
    const count = watchersByGame.get(gameId)!.size
    io.emit('poker:watcher_count', { gameId, count, watchers: getWatcherList(gameId) })
  })

  socket.on('poker:stop_watching', ({ gameId }: { gameId: string }) => {
    if (!gameId) return
    const set = watchersByGame.get(gameId)
    if (set) {
      set.delete(socket.id)
      io.emit('poker:watcher_count', { gameId, count: set.size, watchers: getWatcherList(gameId) })
    }
  })
}

app.prepare().then(() => {
  const httpServer = createServer(async (req, res) => {
    try {
      await handle(req, res, parse(req.url ?? '/', true))
    } catch (err) {
      console.error('Error handling', req.url, err)
      res.statusCode = 500
      res.end('internal server error')
    }
  })

  const io = new Server(httpServer, {
    path: '/games/api/socket/io',
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_URL || `http://${hostname}:${port}`,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  })

  global.io = io

  const postSignal = makeSignalBridge(`http://localhost:${port}/games/api/socket/emit`)
  const tracker = createOnlineTracker(io)
  const watchersByGame = new Map<string, Set<string>>()

  const getWatcherList = (gameId: string): Array<{ userId: string; username: string }> => {
    const sockets = watchersByGame.get(gameId)
    if (!sockets) return []
    const seen = new Set<string>()
    const result: Array<{ userId: string; username: string }> = []
    for (const socketId of sockets) {
      const s = io.sockets.sockets.get(socketId)
      if (s?.data.userId && !seen.has(s.data.userId)) {
        seen.add(s.data.userId)
        result.push({ userId: s.data.userId, username: s.data.username || s.data.userId })
      }
    }
    return result
  }

  io.on('connection', (socket: AppSocket) => {
    socket.on('register', async (data: unknown) => {
      if (!data || typeof data !== 'object') return
      const { userId, token, username } = data as Record<string, string | undefined>
      if (!userId) return

      if (!userId.startsWith('guest-')) {
        if (!token) return
        try {
          const { payload } = await jwtVerify(token, getJwtSecret())
          if (payload.id !== userId) return
        } catch {
          return
        }
      }

      tracker.register(socket, userId, username)
      postSignal('poker:player_reconnected', { userId, username }).catch((err) =>
        console.warn('[Socket] poker:player_reconnected failed:', err instanceof Error ? err.message : err)
      )
    })

    registerPokerHandlers(socket, postSignal, watchersByGame, getWatcherList, io)

    socket.on('disconnect', () => {
      const gone = tracker.disconnect(socket)
      if (gone) {
        postSignal('poker:player_disconnected', { userId: gone }).catch(() => {})
      }
      for (const [gameId, sockets] of watchersByGame) {
        if (sockets.has(socket.id)) {
          sockets.delete(socket.id)
          io.emit('poker:watcher_count', { gameId, count: sockets.size, watchers: getWatcherList(gameId) })
        }
      }
    })
  })

  httpServer
    .once('error', (err) => { console.error(err); process.exit(1) })
    .listen(port, hostname, async () => {
      console.log(`> Ready on http://${hostname}:${port}`)
      console.log(`> Socket.IO running on /games/api/socket/io`)
      const { startAiOnlyWatchdog } = await import('./app/games/poker/lib/server/game/ai-only-watchdog')
      startAiOnlyWatchdog()
      const { restoreActiveTimers } = await import('./app/games/poker/lib/server/timers/poker-timer-controller')
      await restoreActiveTimers()
    })
})
