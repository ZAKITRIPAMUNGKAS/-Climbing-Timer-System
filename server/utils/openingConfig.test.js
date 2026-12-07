const test = require('node:test');
const assert = require('node:assert/strict');
const opening = () => require('./openingConfig');

const photo = '/uploads/opening-123.webp';
const storage = 'https://example.invalid/storage/v1/object/public/uploads/';

test('a saved edit is shown only after leaving and taking Opening again', () => {
    const { applyOpeningVisibility } = opening();
    const onAir = { visible: true, headline: 'KEJURKAB', photos: [null, null, null] };
    const saved = { headline: 'SIRKUIT BARU', photos: [photo, null, null] };
    assert.strictEqual(applyOpeningVisibility(onAir, true, saved), onAir);
    const hidden = applyOpeningVisibility(onAir, false, saved);
    assert.equal(hidden.headline, 'KEJURKAB');
    assert.deepEqual(applyOpeningVisibility(hidden, true, saved), { ...saved, visible: true });
});

test('a settings write cannot change visibility or reference an untrusted photo origin', () => {
    const { parseOpeningConfig, DEFAULT_OPENING } = opening();
    const config = { ...DEFAULT_OPENING, photos: [photo, `${storage}opening-abc.webp`, null] };
    assert.equal(parseOpeningConfig({ ...config, visible: true }, storage).success, false);
    assert.equal(parseOpeningConfig({ ...config, photos: ['https://outside.invalid/opening-123.webp', null, null] }, storage).success, false);
    assert.equal(parseOpeningConfig({ ...config, photos: ['/uploads/../opening-123.webp', null, null] }, storage).success, false);
    assert.deepEqual(parseOpeningConfig({ ...config, headline: '  Kejurkab  ' }, storage).data, { ...config, headline: 'Kejurkab' });
});
