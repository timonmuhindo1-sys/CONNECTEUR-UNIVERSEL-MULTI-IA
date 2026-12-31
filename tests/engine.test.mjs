import assert from 'node:assert';
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const E = require('../assets/engine.js');
const data = JSON.parse(fs.readFileSync(new URL('../data/connectors.json', import.meta.url), 'utf8'));
const connectors = data.connectors;

// Génération vidéo : seul PixVerse a des crédits.
let r = E.rank(connectors, 'video_generation', 'balanced');
assert.deepEqual(r.eligible.map(e => e.connector.name), ['PixVerse']);
assert.equal(r.excluded.find(e => e.connector.name === 'Hailuo AI').reason, '0 crédit');

// Leonardo bloqué : jamais choisi pour les images.
r = E.rank(connectors, 'image_generation', 'quality');
assert.equal(r.eligible.length, 0);

// Montage : CapCut, 100 crédits.
r = E.rank(connectors, 'video_editing', 'cost');
assert.equal(r.eligible[0].connector.name, 'CapCut');

// Plan 45 s : 9 scènes, étapes sans outil signalées, rien de généré.
const plan = E.planVideo(connectors, { prompt: 'grenouille et loup', duration: 45 });
assert.equal(plan.scenes, 9);
assert.equal(plan.readyToGenerate, false);
assert.ok(plan.blockedSteps.includes('Voix'));
assert.equal(plan.steps.find(s => s.id === 'scenes').tool, 'PixVerse');
assert.equal(plan.steps.find(s => s.id === 'editing').tool, 'CapCut');

console.log('engine.test.mjs : tous les tests passent');
