/**
 * Utility functions untuk menghitung ranking Speed Climbing (Classic)
 * 
 * Qualification Rules:
 * - Total Score = Time Lane A + Time Lane B
 * - Ranking: Sort by Total Score ASCENDING (Lowest = Rank 1)
 * - If FALL/FALSE_START/DNS on either lane → INVALID (Unranked)
 * 
 * Finals Rules (Speed Classic):
 * - Each climber runs TWICE: Run 1 (Lane A) + Run 2 (Lane B)
 * - Winner: Lower TOTAL TIME (run1 + run2) wins
 * - If FALL/FS/DNS on either run → Invalid (use qualification rank as tiebreaker)
 */

/**
 * Calculate total time and status for qualification
 * @param {number|null} laneATime - Time for Lane A
 * @param {number|null} laneBTime - Time for Lane B
 * @param {string} laneAStatus - Status for Lane A ('VALID', 'FALL', 'FALSE_START', 'DNS')
 * @param {string} laneBStatus - Status for Lane B ('VALID', 'FALL', 'FALSE_START', 'DNS')
 * @returns {Object} { totalTime, status }
 */
function calculateQualificationScore(laneATime, laneBTime, laneAStatus, laneBStatus) {
    // Check if any lane is invalid
    const isInvalid = 
        laneAStatus !== 'VALID' || 
        laneBStatus !== 'VALID' || 
        laneATime === null || 
        laneBTime === null;
    
    if (isInvalid) {
        return {
            totalTime: null,
            status: 'INVALID'
        };
    }
    
    // Calculate total time - round to 3 decimal places for consistency
    const totalTime = Math.round((laneATime + laneBTime) * 1000) / 1000;
    
    return {
        totalTime: totalTime,
        status: 'VALID'
    };
}

/**
 * Calculate winner for finals match
 * @param {number|null} timeA - Time for Climber A
 * @param {number|null} timeB - Time for Climber B
 * @param {string} statusA - Status for Climber A
 * @param {string} statusB - Status for Climber B
 * @param {number} climberAId - ID of Climber A
 * @param {number} climberBId - ID of Climber B
 * @param {number|null} rankA - Qualification rank of Climber A (lower = better)
 * @param {number|null} rankB - Qualification rank of Climber B (lower = better)
 * @returns {number|null} Winner ID (null if both invalid or tie)
 */
function calculateFinalsWinner(timeA, timeB, statusA, statusB, climberAId, climberBId, rankA = null, rankB = null) {
    // If both are invalid (FALL/FS/DNS), use qualification rank as tiebreaker
    if (statusA !== 'VALID' && statusB !== 'VALID') {
        // If both have ranks, lower rank (better seed) wins
        if (rankA !== null && rankB !== null) {
            return rankA < rankB ? climberAId : climberBId;
        }
        // If only one has rank, that one wins
        if (rankA !== null) return climberAId;
        if (rankB !== null) return climberBId;
        // No rank info, return null (manual decision needed)
        return null;
    }
    
    // If only A is valid, A wins
    if (statusA === 'VALID' && statusB !== 'VALID') {
        return climberAId;
    }
    
    // If only B is valid, B wins
    if (statusA !== 'VALID' && statusB === 'VALID') {
        return climberBId;
    }
    
    // Both are valid, compare times
    if (timeA !== null && timeB !== null) {
        if (timeA < timeB) {
            return climberAId;
        } else if (timeB < timeA) {
            return climberBId;
        } else {
            // Tie in time - use qualification rank as tiebreaker
            if (rankA !== null && rankB !== null) {
                return rankA < rankB ? climberAId : climberBId;
            }
            // No rank info for tiebreaker
            return null;
        }
    }
    
    return null;
}

/**
 * Sort qualification scores and assign ranks
 * RULE: Waktu terendah (tercepat) = Rank 1, waktu lebih tinggi = rank lebih tinggi
 * @param {Array} scores - Array of qualification score objects with totalTime and status
 * @returns {Array} Sorted scores with ranks assigned (rank 1 = fastest time)
 */
function rankQualificationScores(scores) {
    // Separate valid and invalid scores
    const validScores = scores.filter(s => s.status === 'VALID' && (s.totalTime !== null || s.total_time !== null));
    const invalidScores = scores.filter(s => s.status === 'INVALID' || (s.totalTime === null && s.total_time === null));
    
    // Normalize totalTime field (handle both totalTime and total_time)
    validScores.forEach(score => {
        if (score.totalTime === undefined && score.total_time !== undefined) {
            score.totalTime = score.total_time;
        }
    });
    
    // Sort valid scores by totalTime ASCENDING (waktu terendah = rank 1)
    validScores.sort((a, b) => {
        const timeA = a.totalTime !== undefined ? a.totalTime : a.total_time;
        const timeB = b.totalTime !== undefined ? b.totalTime : b.total_time;
        
        if (timeA === null || timeA === undefined) return 1;
        if (timeB === null || timeB === undefined) return -1;
        return timeA - timeB; // ASCENDING: lower time = better rank
    });
    
    // Assign ranks to valid scores (waktu terendah = rank 1)
    validScores.forEach((score, index) => {
        score.rank = index + 1; // Index 0 = Rank 1, Index 1 = Rank 2, etc.
    });
    
    // Invalid scores get null rank (unranked)
    invalidScores.forEach(score => {
        score.rank = null;
    });
    
    // Combine: valid (ranked) first, then invalid (unranked)
    return [...validScores, ...invalidScores];
}

/**
 * Calculate total time for a climber's two runs (Speed Classic Finals)
 * @param {number|null} run1Time - Time for Run 1 (Lane A)
 * @param {number|null} run2Time - Time for Run 2 (Lane B)
 * @param {string} run1Status - Status for Run 1
 * @param {string} run2Status - Status for Run 2
 * @returns {Object} { totalTime, status, isValid }
 */
function calculateClassicFinalsTotal(run1Time, run2Time, run1Status, run2Status) {
    // Parse times to ensure they are numbers (database might return strings)
    const parsedRun1Time = run1Time !== null && run1Time !== undefined ? parseFloat(run1Time) : null;
    const parsedRun2Time = run2Time !== null && run2Time !== undefined ? parseFloat(run2Time) : null;
    
    // Check if any run is invalid
    const isInvalid = 
        run1Status !== 'VALID' || 
        run2Status !== 'VALID' || 
        parsedRun1Time === null || 
        parsedRun2Time === null ||
        !Number.isFinite(parsedRun1Time) ||
        !Number.isFinite(parsedRun2Time);
    
    if (isInvalid) {
        return {
            totalTime: null,
            status: 'INVALID',
            isValid: false
        };
    }
    
    // Calculate total time - round to 3 decimal places
    const totalTime = Math.round((parsedRun1Time + parsedRun2Time) * 1000) / 1000;
    
    return {
        totalTime: totalTime,
        status: 'VALID',
        isValid: true
    };
}

/**
 * Calculate winner for Speed Classic Finals match (two runs per climber)
 * @param {Object} climberA - { run1Time, run2Time, run1Status, run2Status, id, rank }
 * @param {Object} climberB - { run1Time, run2Time, run1Status, run2Status, id, rank }
 * @returns {number|null} Winner ID (null if both invalid or tie)
 */
function calculateClassicFinalsWinner(climberA, climberB) {
    if (!climberB?.id) return climberA.id;

    function resolveResult({ run1Time, run2Time, run1Status = 'VALID', run2Status = 'VALID' }) {
        const total = calculateClassicFinalsTotal(run1Time, run2Time, run1Status, run2Status);
        const terminalStatuses = ['FALL', 'FALSE_START', 'DNS'];
        const isComplete = total.isValid || [run1Status, run2Status].some(status => terminalStatuses.includes(status));
        return { ...total, isComplete };
    }

    const a = resolveResult(climberA);
    const b = resolveResult(climberB);
    if (!a.isComplete || !b.isComplete) return null;
    if (a.isValid !== b.isValid) return a.isValid ? climberA.id : climberB.id;
    if (a.totalTime !== b.totalTime) return a.totalTime < b.totalTime ? climberA.id : climberB.id;

    const rankA = climberA.rank == null ? Infinity : Number(climberA.rank);
    const rankB = climberB.rank == null ? Infinity : Number(climberB.rank);
    if (rankA === rankB) return null;
    return rankA < rankB ? climberA.id : climberB.id;
}

const stageBySize = {
    2: 'Big Final',
    4: 'Semi Final',
    8: 'Quarter Final',
    16: 'Round of 16'
};

function seedSpeedBracket(qualification) {
    const size = 2 ** Math.ceil(Math.log2(qualification.length));
    let seedOrder = [1, 2];
    for (let slots = 4; slots <= size; slots *= 2) {
        seedOrder = seedOrder.flatMap(seed => [seed, slots + 1 - seed]);
    }

    const matches = [];
    for (let i = 0; i < seedOrder.length; i += 2) {
        const [seedA, seedB] = seedOrder.slice(i, i + 2).sort((a, b) => a - b);
        matches.push({
            stage: stageBySize[size],
            climber_a_id: qualification[seedA - 1].climber_id,
            climber_b_id: qualification[seedB - 1]?.climber_id ?? null,
            order: i / 2 + 1
        });
    }
    return matches;
}

function advanceSpeedBracket(allMatches, ranks) {
    const stages = ['Small Final', 'Big Final', 'Semi Final', 'Quarter Final', 'Round of 16'];
    const stage = stages.find(name => allMatches.some(match => match.stage === name));
    if (!stage) return { error: 'Generate the initial bracket first.' };
    if (stage === 'Small Final' || stage === 'Big Final') {
        return { error: 'All rounds already generated.' };
    }

    const matches = allMatches.filter(match => match.stage === stage);
    const size = Number(Object.keys(stageBySize).find(key => stageBySize[key] === stage));
    const matchByOrder = new Map(matches.map(match => [Number(match.match_order), match]));
    const ordered = Array.from({ length: size / 2 }, (_, i) => matchByOrder.get(i + 1));
    if (matches.length !== ordered.length || ordered.some(match => !match)) {
        return { error: `Bracket has missing or duplicate ${stage} matches.` };
    }

    const winners = ordered.map(({ winner_id, climber_a_id, climber_b_id }) => {
        if (climber_b_id == null) return climber_a_id;
        return winner_id === climber_a_id || winner_id === climber_b_id ? winner_id : null;
    });
    if (winners.some(id => id == null)) return { error: `Complete ${stage} first.` };
    if (new Set(winners).size !== winners.length) return { error: `Duplicate winners in ${stage}.` };

    function pair(stage, first, second, order) {
        const [climber_a_id, climber_b_id = null] = [first, second]
            .filter(id => id != null)
            .sort((a, b) => (ranks[a] ?? Infinity) - (ranks[b] ?? Infinity));
        return { stage, climber_a_id, climber_b_id, order };
    }

    if (stage === 'Semi Final') {
        const losers = ordered.map(({ climber_a_id, climber_b_id }, i) =>
            winners[i] === climber_a_id ? climber_b_id : climber_a_id);
        const finals = [];
        if (losers.some(id => id != null)) finals.push(pair('Small Final', ...losers, 1));
        finals.push(pair('Big Final', ...winners, 1));
        return { matches: finals };
    }

    const next = [];
    for (let i = 0; i < winners.length; i += 2) {
        next.push(pair(stageBySize[size / 2], winners[i], winners[i + 1], i / 2 + 1));
    }
    return { matches: next };
}

module.exports = {
    calculateQualificationScore,
    calculateFinalsWinner,
    calculateClassicFinalsTotal,
    calculateClassicFinalsWinner,
    rankQualificationScores,
    seedSpeedBracket,
    advanceSpeedBracket
};
