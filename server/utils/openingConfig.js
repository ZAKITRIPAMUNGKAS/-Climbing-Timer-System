const { z } = require('zod');

const DEFAULT_OPENING = {
    theme: 'cobalt-rush',
    eyebrow: 'SIRKUIT PANJAT TEBING',
    headline: 'SOLO RAYA 2026',
    subheadline: 'GRAND FINAL — BOULDER & SPEED CHAMPIONSHIP',
    spotlightLabel: 'KATEGORI PERTANDINGAN',
    spotlightTitle: 'SPEED & BOULDER',
    spotlightSubtitle: 'Kualifikasi hingga babak final',
    venue: 'FPTI KARANGANYAR • JAWA TENGAH',
    dateLabel: 'LIVE STREAMING RESMI',
    ctaBadge: 'PERTANDINGAN SEGERA DIMULAI',
    photos: [null, null, null],
    showLogos: true,
    showSponsors: true
};

const text = (max) => z.string().trim().max(max);
const configSchema = z.strictObject({
    theme: z.enum(['cobalt-rush', 'championship-gold', 'midnight-neon', 'clean-studio']),
    eyebrow: text(50),
    headline: text(66).min(1),
    subheadline: text(100),
    spotlightLabel: text(50),
    spotlightTitle: text(66),
    spotlightSubtitle: text(100),
    venue: text(72),
    dateLabel: text(36),
    ctaBadge: text(64),
    photos: z.array(z.string().max(512).nullable()).length(3),
    showLogos: z.boolean(),
    showSponsors: z.boolean()
});

function parseOpeningConfig(input, storagePrefix) {
    return configSchema.refine(({ photos }) => photos.every((photo) => {
        if (photo === null) return true;
        const prefix = photo.startsWith('/uploads/') ? '/uploads/' : storagePrefix;
        return prefix && photo.startsWith(prefix) && /^opening-[\da-z-]+\.webp$/i.test(photo.slice(prefix.length));
    }), { path: ['photos'], message: 'Pilih foto dari unggahan intro.' }).safeParse(input);
}

function openingConfigFrom(layer) {
    return Object.fromEntries(Object.entries(DEFAULT_OPENING).map(([key, fallback]) => [key, layer?.[key] ?? fallback]));
}

function applyOpeningVisibility(current, visible, saved) {
    if (current.visible === visible) return current;
    return { ...(visible ? saved : current), visible };
}

module.exports = { DEFAULT_OPENING, parseOpeningConfig, openingConfigFrom, applyOpeningVisibility };
