import assert from 'node:assert';
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const E = require('../assets/engine.js');
const data = JSON.parse(fs.readFileSync(new URL('../data/connectors.json', import.meta.url), 'utf8'));
const connectors = data.connectors;

// Génération vidéo : outils avec crédits, triés.
let r = E.rank(connectors, 'video_generation', 'balanced');
assert.deepEqual(r.eligible.map(e => e.connector.name), ['Pavo AI', 'PixVerse', 'Kling AI', 'Videogrid AI']);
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
assert.equal(plan.steps.find(s => s.id === 'scenes').tool, 'Pavo AI');
assert.equal(plan.steps.find(s => s.id === 'editing').tool, 'CapCut');

// Chat : intentions comprises sans réseau.
let intent = E.parseIntent('Connecte PixVerse', connectors);
assert.equal(intent.type, 'connect');
assert.equal(intent.connector.id, 'pixverse');
assert.equal(E.PROVIDER_URLS.pixverse, 'https://app.pixverse.ai');

intent = E.parseIntent('Crée une vidéo de 45 secondes : grenouille et loup', connectors);
assert.equal(intent.type, 'video');
assert.equal(intent.duration, 45);
assert.equal(intent.mode, 'text');

intent = E.parseIntent('Crée une vidéo à partir de cette image, 1 minute', connectors);
assert.equal(intent.mode, 'image');
assert.equal(intent.duration, 60);

intent = E.parseIntent('Connecte Runway', connectors);
assert.equal(intent.type, 'connect');
assert.equal(intent.connector.id, 'runway');
assert.equal(E.PROVIDER_URLS.runway, 'https://runwayml.com');

console.log('engine.test.mjs : tous les tests passent');
