// Watchdog that detects and resets orphaned locked games.
// Runs every 60 seconds and covers three orphan conditions:
//   1. Locked game with no human players (AI-only), locked > 5 min
//   2. Locked game where all human players have disconnected, locked > 5 min
//   3. Locked game with an expired action timer (lost on server restart), expired > 3 min

import { PokerGame } from '@/app/games/poker/lib/models/poker-game';
import { connectToDatabase } from '@/app/lib/mongoose';
import { resetSingletonGame } from './singleton-game';
import { PokerSocketEmitter, isPlayerConnected } from '@/app/lib/utils/socket-helper';

const INTERVAL_MS = 60 * 1000;
const STALE_THRESHOLD_MS = 5 * 60 * 1000;
const STUCK_TIMER_THRESHOLD_MS = 3 * 60 * 1000;

async function checkForOrphanedGames(): Promise<void> {
    try {
        await connectToDatabase();

        const staleCutoff = new Date(Date.now() - STALE_THRESHOLD_MS);
        const stuckTimerCutoff = new Date(Date.now() - STUCK_TIMER_THRESHOLD_MS);

        const candidates = await PokerGame.find(
            {
                locked: true,
                $or: [
                    { lockedAt: { $lt: staleCutoff } },
                    { 'actionTimer.expiresAt': { $lt: stuckTimerCutoff } },
                ],
            },
            { _id: 1, players: 1, lockedAt: 1, actionTimer: 1 }
        ).lean();

        for (const game of candidates) {
            const players = game.players as Array<{ isAI?: boolean; id?: string; username?: string }>;
            const humans = players.filter(p => !p.isAI);

            const isStale = game.lockedAt && game.lockedAt < staleCutoff;
            const hasStuckTimer = game.actionTimer?.expiresAt && game.actionTimer.expiresAt < stuckTimerCutoff;

            const noHumans = humans.length === 0;
            const allDisconnected = humans.length > 0 && humans.every(p =>
                !isPlayerConnected(p.id ?? '', p.username)
            );

            const isOrphaned =
                (isStale && (noHumans || allDisconnected)) ||
                hasStuckTimer;

            if (isOrphaned) {
                const reason = noHumans ? 'no-humans' : allDisconnected ? 'all-disconnected' : 'stuck-timer';
                console.log(`[OrphanWatchdog] Resetting orphaned game ${game._id} (${reason})`);
                await resetSingletonGame(String(game._id));
                await PokerSocketEmitter.emitGameStaleReset();
            }
        }
    } catch (err) {
        console.error('[OrphanWatchdog] Error during check:', err);
    }
}

export function startAiOnlyWatchdog(): void {
    setInterval(checkForOrphanedGames, INTERVAL_MS);
}
