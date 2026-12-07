/**
 * Utility function untuk menghitung poin Boulder berdasarkan sistem Kejurnas FPTI
 * 
 * Rules:
 * - Base TOP Score: 25.0 points
 * - Base ZONE Score: 10.0 points
 * - Deduction: 0.1 points per extra attempt
 * 
 * Formula:
 * - If Top reached: Score = 25 - ((top_attempts - 1) * 0.1)
 * - If Zone reached (No Top): Score = 10 - ((zone_attempts - 1) * 0.1)
 * - If Fail: Score = 0
 * 
 * Note: If an athlete gets Top, the Zone score is ignored/overwritten by the Top score.
 * 
 * @param {boolean} isTop - Whether the climber reached the top
 * @param {number} topAttempts - Number of attempts to reach top (0 if not reached)
 * @param {boolean} isZone - Whether the climber reached the zone
 * @param {number} zoneAttempts - Number of attempts to reach zone (0 if not reached)
 * @returns {number} Calculated score (float)
 */
function calculateBoulderScore(isTop, topAttempts, isZone, zoneAttempts) {
    // If Top is reached, use Top formula
    if (isTop && topAttempts > 0) {
        // Score = 25 - ((top_attempts - 1) * 0.1)
        const score = 25.0 - ((topAttempts - 1) * 0.1);
        // Ensure score doesn't go below 0
        return Math.max(0, parseFloat(score.toFixed(1)));
    }
    
    // If Zone is reached (but no Top), use Zone formula
    if (isZone && zoneAttempts > 0) {
        // Score = 10 - ((zone_attempts - 1) * 0.1)
        const score = 10.0 - ((zoneAttempts - 1) * 0.1);
        // Ensure score doesn't go below 0
        return Math.max(0, parseFloat(score.toFixed(1)));
    }
    
    // If neither Top nor Zone reached, score is 0
    return 0.0;
}

const emptyScore = {
    attempts: 0,
    reached_zone: false,
    reached_top: false,
    zone_attempt: null,
    top_attempt: null,
    is_finalized: false,
    is_locked: false,
    is_disqualified: false,
    is_dns: false
};

function applyBoulderScoreAction(existing, action) {
    if (action === 'reset') return { score: { ...existing, ...emptyScore } };
    const score = {
        ...emptyScore,
        ...existing,
        attempts: existing?.attempts ?? 0,
        reached_zone: Boolean(existing?.reached_zone),
        reached_top: Boolean(existing?.reached_top),
        zone_attempt: existing?.zone_attempt ?? null,
        top_attempt: existing?.top_attempt ?? null,
        is_finalized: Boolean(existing?.is_finalized),
        is_locked: Boolean(existing?.is_locked),
        is_disqualified: Boolean(existing?.is_disqualified),
        is_dns: Boolean(existing?.is_dns)
    };

    if (action === 'reopen') {
        if (!existing) return { status: 404, error: 'Skor belum tercatat.' };
        score.is_locked = false;
        score.is_finalized = false;
        score.is_dns = false;
        return { score };
    }
    const undoAchievement = action === 'undo_top' || action === 'undo_zone';
    if (score.is_locked || (score.is_finalized && (!undoAchievement || score.is_dns))) {
        return { status: 403, error: 'Skor sudah dikunci atau difinalisasi. Buka kembali untuk mengubahnya.' };
    }
    if (score.is_disqualified && action !== 'disqualify') {
        return { status: 409, error: 'Batalkan diskualifikasi sebelum mengubah skor.' };
    }
    if (score.attempts === 0 && ['zone', 'top', 'finalize'].includes(action)) {
        return { status: 409, error: 'Catat minimal satu percobaan terlebih dahulu.' };
    }

    switch (action) {
        case 'attempt':
            score.attempts += 1;
            break;
        case 'undo_attempt': {
            const minimum = score.reached_zone || score.reached_top ? 1 : 0;
            if (score.attempts <= minimum) {
                return { status: 409, error: 'Jumlah percobaan tidak bisa dikurangi lagi.' };
            }
            score.attempts -= 1;
            if (score.zone_attempt > score.attempts) score.zone_attempt = score.attempts;
            if (score.top_attempt > score.attempts) score.top_attempt = score.attempts;
            break;
        }
        case 'zone':
            if (score.reached_zone) return { status: 400, error: 'Zone already reached' };
            score.reached_zone = true;
            score.zone_attempt = score.attempts;
            break;
        case 'undo_zone':
            if (score.reached_top) return { status: 409, error: 'Batalkan Top sebelum membatalkan Zone.' };
            score.reached_zone = false;
            score.zone_attempt = null;
            break;
        case 'top':
            if (score.reached_top) return { status: 400, error: 'Top already reached' };
            score.reached_top = true;
            score.top_attempt = score.attempts;
            if (!score.reached_zone) {
                score.reached_zone = true;
                score.zone_attempt = score.attempts;
            }
            score.is_finalized = true;
            break;
        case 'undo_top':
            if (!score.reached_top) return { status: 409, error: 'Top belum tercatat.' };
            score.reached_top = false;
            score.top_attempt = null;
            score.is_finalized = false;
            break;
        case 'finalize':
            score.is_finalized = true;
            break;
        case 'dns':
            score.is_dns = true;
            score.is_finalized = true;
            break;
        case 'disqualify':
            score.is_disqualified = !score.is_disqualified;
            score.is_finalized = score.is_disqualified;
            if (score.is_disqualified) {
                Object.assign(score, emptyScore, {
                    is_disqualified: true,
                    is_finalized: true
                });
            }
            break;
    }
    return { score };
}

module.exports = { calculateBoulderScore, applyBoulderScoreAction };

