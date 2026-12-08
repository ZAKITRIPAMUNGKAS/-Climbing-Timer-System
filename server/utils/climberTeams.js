const teamColumns = ['team', 'tim', 'team name', 'nama tim', 'kontingen', 'sekolah', 'school', 'tim/sekolah', 'tim / sekolah', 'asal sekolah', 'asal tim', 'nama sekolah'];

function getImportedTeam(row) {
    for (const column of teamColumns) {
        const team = row[column]?.trim();
        if (team && team !== '-') return team;
    }
    return '';
}

async function fillMissingTeams(connection, target, targetId, sourceClimbers) {
    let updated = 0;
    for (const climber of sourceClimbers) {
        const team = getImportedTeam(climber);
        if (!team) continue;
        const [result] = await connection.execute(
            `UPDATE ${target.climbers} SET team = ?
             WHERE ${target.competitionKey} = ? AND bib_number = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?))
             AND (team IS NULL OR TRIM(team) IN ('', '-'))`,
            [team, targetId, climber.bib_number, climber.name]
        );
        updated += result.affectedRows;
    }
    return updated;
}

module.exports = { getImportedTeam, fillMissingTeams };
