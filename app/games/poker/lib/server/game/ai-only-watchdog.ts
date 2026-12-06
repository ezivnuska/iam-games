// Watchdog that resets locked games where all human players have left.
// Runs every 2 minutes and targets games locked for more than 5 minutes with no humans.

import { PokerGame } from '@/app/games/poker/lib/models/poker-game';
import { connectToDatabase } from '@/app/lib/mongoose';
import { resetSingletonGame } from './singleton-game';

const INTERVAL_MS = 2 * 60 * 1000;   // 2 minutes
const STALE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

async function checkForAiOnlyGames(): Promise<void> {
    try {
        await connectToDatabase();
        const cutoff = new Date(Date.now() - STALE_THRESHOLD_MS);
        const candidates = await PokerGame.find(
            { locked: true, lockedAt: { $lt: cutoff } },
            { _id: 1, players: 1 }
        ).lean();

        for (const game of candidates) {
            const hasHuman = (game.players as Array<{ isAI?: boolean }>).some((p) => !p.isAI);
            if (!hasHuman) {
                console.log(`[AiOnlyWatchdog] Resetting AI-only game ${game._id}`);
                await resetSingletonGame(String(game._id));
            }
        }
    } catch (err) {
        console.error('[AiOnlyWatchdog] Error during check:', err);
    }
}

export function startAiOnlyWatchdog(): void {
    setInterval(checkForAiOnlyGames, INTERVAL_MS);
}
