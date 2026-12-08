const assert = require('node:assert/strict');
const test = require('node:test');
const { DatabaseSync } = require('node:sqlite');
const { getImportedTeam, fillMissingTeams } = require('./climberTeams');

test('imports team from spaced or unspaced Indonesian column names and skips placeholders', () => {
    assert.equal(getImportedTeam({ 'tim/sekolah': ' SMA 1 ' }), 'SMA 1');
    assert.equal(getImportedTeam({ 'tim / sekolah': 'SMA 2' }), 'SMA 2');
    assert.equal(getImportedTeam({ team: '-', 'asal sekolah': 'SMA 3' }), 'SMA 3');
    assert.equal(getImportedTeam({ nama: 'Atlet' }), '');
});

test('fills only blank teams of existing finalists with matching name and BIB', async (t) => {
    const db = new DatabaseSync(':memory:');
    t.after(() => db.close());
    db.exec(`CREATE TABLE climbers (competition_id INTEGER, bib_number INTEGER, name TEXT, team TEXT);
        INSERT INTO climbers VALUES (20, 1, 'Sigit', NULL), (20, 2, 'Sunan', 'Tim tetap'),
        (20, 3, 'Alion', '-'), (20, 4, 'Selvi', '   '), (21, 1, 'Sigit', 'Tim lain');`);
    const connection = { execute: async (sql, args) => [{ affectedRows: db.prepare(sql).run(...args).changes }] };
    const target = { climbers: 'climbers', competitionKey: 'competition_id' };
    const source = [
        { bib_number: 1, name: ' sigit ', team: 'SMA 1' },
        { bib_number: 2, name: 'Sunan', team: 'SMA 2' },
        { bib_number: 3, name: 'Nama berbeda', team: 'SMA 3' },
        { bib_number: 4, name: 'Selvi', team: 'SMA 4' },
        { bib_number: 5, name: 'Bukan finalis', team: 'SMA 5' }
    ];
    assert.equal(await fillMissingTeams(connection, target, 20, source), 2);
    assert.deepEqual(db.prepare('SELECT team FROM climbers ORDER BY competition_id, bib_number').all().map(row => row.team),
        ['SMA 1', 'Tim tetap', '-', 'SMA 4', 'Tim lain']);
    assert.equal(await fillMissingTeams(connection, target, 20, source), 0);
});
