// app/api/socket/io.ts

import { Server as SocketIOServer } from 'socket.io'
import { socketEmit } from '@iam/shared-types'

declare global {
    var io: SocketIOServer | undefined
}

export function getIO(): SocketIOServer | null {
    if (typeof global.io === 'undefined') {
        return null
    }
    return global.io
}

export async function emitViaAPI(event: string, data: unknown, room?: string, excludeUserId?: string) {
    const internalSecret = process.env.INTERNAL_SECRET
    if (!internalSecret) throw new Error('[emitViaAPI] INTERNAL_SECRET is not configured')
    await socketEmit(
        `http://localhost:${process.env.PORT ?? '3002'}/games/api/socket/emit`,
        internalSecret, event, data, { room, excludeUserId }
    )
}
