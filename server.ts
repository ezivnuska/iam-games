// server.ts
// Custom Next.js server with Socket.IO support.
// Run via: tsx server.ts

import { config } from 'dotenv'
import { expand } from 'dotenv-expand'
import path from 'path'

const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env.development'
expand(config({ path: path.resolve(process.cwd(), envFile) }))
config({ path: path.resolve(process.cwd(), '.env') })
if (process.env.NODE_ENV !== 'production') {
  config({ path: path.resolve(process.cwd(), '.env.local'), override: true })
}

import { createServer } from 'http'
import { parse } from 'url'
import next from 'next'
import { Server, Socket } from 'socket.io'
import { jwtVerify } from 'jose'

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

app.prepare().then(() => {
    const httpServer = createServer(async (req, res) => {
        try {
            const parsedUrl = parse(req.url ?? '/', true)
            await handle(req, res, parsedUrl)
        } catch (err) {
            console.error('Error occurred handling', req.url, err)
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

    const internalHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-internal-secret': process.env.INTERNAL_SECRET ?? '',
    }

    const getJwtSecret = () => {
        if (!process.env.GAMES_TOKEN_SECRET) throw new Error('GAMES_TOKEN_SECRET is not set')
        return new TextEncoder().encode(process.env.GAMES_TOKEN_SECRET)
    }

    const onlineUsers = new Map<string, Set<string>>()
    const onlineUsernames = new Map<string, string>()
    // gameId → Set of socket IDs currently on the poker page
    const watchersByGame = new Map<string, Set<string>>()

    // Build deduplicated list of watching users from socket data for a given game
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

            socket.data.userId = userId
            socket.data.username = username
            socket.join(`user:${userId}`)

            const isNewUser = !onlineUsers.has(userId)
            if (isNewUser) onlineUsers.set(userId, new Set())
            onlineUsers.get(userId)!.add(socket.id)
            onlineUsernames.set(userId, username || userId)

            setImmediate(() => {
                const userIds = Array.from(onlineUsers.keys())
                socket.emit('users:online', { userIds })
                if (isNewUser) {
                    socket.broadcast.emit('user:online', { userId, username: username || userId })
                }
            })

            try {
                await fetch(`http://localhost:${port}/games/api/socket/emit`, {
                    method: 'POST',
                    headers: internalHeaders,
                    body: JSON.stringify({ signal: 'poker:player_reconnected', userId, username }),
                })
            } catch (err) {
                console.warn('[Socket] poker:player_reconnected fetch failed:', err instanceof Error ? err.message : err)
            }
        })

        socket.on('poker:join_game', async ({ gameId, username }: { gameId: string; username?: string }) => {
            try {
                if (!socket.data.userId) { socket.emit('poker:join_error', { error: 'Not authenticated' }); return }
                const res = await fetch(`http://localhost:${port}/games/api/socket/emit`, {
                    method: 'POST', headers: internalHeaders,
                    body: JSON.stringify({ signal: 'poker:join_game', gameId, userId: socket.data.userId, username: username || 'Guest' }),
                })
                const result = await res.json()
                if (!res.ok) socket.emit('poker:join_error', { error: result.error })
                else socket.emit('poker:join_success', { gameState: result.gameState, userId: result.userId, username: result.username })
            } catch (err) {
                socket.emit('poker:join_error', { error: err instanceof Error ? err.message : 'Failed to join' })
            }
        })

        socket.on('poker:leave_game', async ({ gameId }: { gameId: string }) => {
            try {
                if (!socket.data.userId) { socket.emit('poker:leave_error', { error: 'Not authenticated' }); return }
                const res = await fetch(`http://localhost:${port}/games/api/socket/emit`, {
                    method: 'POST', headers: internalHeaders,
                    body: JSON.stringify({ signal: 'poker:leave_game', gameId, userId: socket.data.userId }),
                })
                const result = await res.json()
                if (!res.ok) socket.emit('poker:leave_error', { error: result.error })
                else socket.emit('poker:leave_success', { gameState: result.gameState })
            } catch (err) {
                socket.emit('poker:leave_error', { error: err instanceof Error ? err.message : 'Failed to leave' })
            }
        })

        socket.on('poker:ready_for_next_turn', async ({ gameId }: { gameId: string }) => {
            try {
                await fetch(`http://localhost:${port}/games/api/socket/emit`, {
                    method: 'POST', headers: internalHeaders,
                    body: JSON.stringify({ signal: 'poker:ready_for_next_turn', gameId, userId: socket.data.userId }),
                })
            } catch (err) {
                console.warn('[Socket] poker:ready_for_next_turn fetch failed:', err instanceof Error ? err.message : err)
            }
        })

        socket.on('poker:bet', async ({ gameId, chipCount }: { gameId: string; chipCount: number }) => {
            try {
                if (!socket.data.userId) { socket.emit('poker:bet_error', { error: 'Not authenticated' }); return }
                const res = await fetch(`http://localhost:${port}/games/api/socket/emit`, {
                    method: 'POST', headers: internalHeaders,
                    body: JSON.stringify({ signal: 'poker:bet', gameId, userId: socket.data.userId, chipCount }),
                })
                const result = await res.json()
                if (!res.ok) socket.emit('poker:bet_error', { error: result.error })
                else socket.emit('poker:bet_success', { success: true })
            } catch (err) {
                socket.emit('poker:bet_error', { error: err instanceof Error ? err.message : 'Failed to bet' })
            }
        })

        socket.on('poker:fold', async ({ gameId }: { gameId: string }) => {
            try {
                if (!socket.data.userId) { socket.emit('poker:fold_error', { error: 'Not authenticated' }); return }
                const res = await fetch(`http://localhost:${port}/games/api/socket/emit`, {
                    method: 'POST', headers: internalHeaders,
                    body: JSON.stringify({ signal: 'poker:fold', gameId, userId: socket.data.userId }),
                })
                const result = await res.json()
                if (!res.ok) socket.emit('poker:fold_error', { error: result.error })
                else socket.emit('poker:fold_success', { success: true })
            } catch (err) {
                socket.emit('poker:fold_error', { error: err instanceof Error ? err.message : 'Failed to fold' })
            }
        })

        socket.on('poker:set_timer_action', async ({ gameId, timerAction, betAmount }: { gameId: string; timerAction: string; betAmount?: number }) => {
            try {
                if (!socket.data.userId) { socket.emit('poker:timer_error', { error: 'Not authenticated' }); return }
                const res = await fetch(`http://localhost:${port}/games/api/socket/emit`, {
                    method: 'POST', headers: internalHeaders,
                    body: JSON.stringify({ signal: 'poker:set_timer_action', gameId, userId: socket.data.userId, timerAction, betAmount }),
                })
                const result = await res.json()
                if (!res.ok) socket.emit('poker:timer_error', { error: result.error })
                else socket.emit('poker:timer_success', { success: true })
            } catch (err) {
                socket.emit('poker:timer_error', { error: err instanceof Error ? err.message : 'Failed to set timer action' })
            }
        })

        socket.on('poker:set_presence', async ({ gameId, isAway }: { gameId: string; isAway: boolean }) => {
            try {
                if (!socket.data.userId) return
                await fetch(`http://localhost:${port}/games/api/socket/emit`, {
                    method: 'POST', headers: internalHeaders,
                    body: JSON.stringify({ signal: 'poker:set_presence', gameId, userId: socket.data.userId, isAway }),
                })
            } catch (err) {
                console.warn('[Socket] poker:set_presence fetch failed:', err instanceof Error ? err.message : err)
            }
        })

        socket.on('poker:winner_notification_complete', async ({ gameId }: { gameId: string }) => {
            try {
                await fetch(`http://localhost:${port}/games/api/socket/emit`, {
                    method: 'POST', headers: internalHeaders,
                    body: JSON.stringify({ signal: 'poker:winner_notification_complete', gameId, userId: socket.data.userId }),
                })
            } catch (err) {
                console.warn('[Socket] poker:winner_notification_complete fetch failed:', err instanceof Error ? err.message : err)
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

        socket.on('disconnect', () => {
            if (socket.data.userId) {
                const userId = socket.data.userId
                const userSockets = onlineUsers.get(userId)
                if (userSockets) {
                    userSockets.delete(socket.id)
                    if (userSockets.size === 0) {
                        onlineUsers.delete(userId)
                        onlineUsernames.delete(userId)
                        io.emit('user:offline', { userId })
                        fetch(`http://localhost:${port}/games/api/socket/emit`, {
                            method: 'POST',
                            headers: internalHeaders,
                            body: JSON.stringify({ signal: 'poker:player_disconnected', userId }),
                        }).catch(() => { /* fire-and-forget */ })
                    }
                }
            }
            // Remove from all watcher sets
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
