# Connecteur Universel Multi-IA

Plateforme d'orchestration multi-IA de Timon : catalogue de connecteurs,
moteur de sélection automatique et pipeline vidéo, développée par segments
testables. **Aucune génération et aucun crédit dépensé sans les instructions
de Timon. Aucune clé API dans le code.**

## Guide de démarrage et critères v1 (v0.3.45)

Démarrage : ouvrir `index.html` (chat local), ou lancer le backend
`python3 backend/server.py` puis ouvrir l'adresse locale affichée.
Tests : `python3 -m unittest discover -s tests` et `node tests/engine.test.mjs`.

Checklist v1 : chat, conversations/branches, brouillons, plans,
export/import, connecteurs et limites compris, diagnostic local,
fiche confidentialité, tests verts.

Limites écrites : l'application prépare des plans, elle ne génère pas
de vidéo ; aucune API fournisseur configurée ; aucun quota gratuit
quotidien garanti ; aucune clé API dans le code ; aucun crédit dépensé
sans les instructions de Timon.

## Version 0.3.10 — documentation de l'état réel (1er janvier 2027)

État réel, sans promesse de génération :
- Interface simple : chat seul en accueil, menu ⋯ en haut à droite → Connecteurs (applications à connecter sur leurs sites officiels) et effacement de l'historique local.
- Historique du chat gardé sur l'appareil seulement (60 messages) ; les médias importés ne sont jamais conservés ni envoyés.
- Garde de faisabilité : un outil dont le solde est sous le minimum réel d'une scène est exclu avec la raison. Avec les soldes vérifiés le 2027-01-01, aucun outil vidéo n'est faisable (PixVerse 3/16, Kling 10/12, Videogrid 1/20, Pavo 2 s/4 s).
- PixVerse : vérification API en lecture seule côté serveur (PIXVERSE_API_KEY) ; crédits API distincts et payants, les crédits web gratuits ne passent pas dans l'API. Sans clé : « API non connectée », aucun appel réseau.
- Cerveau orchestrateur : /api/chat/status donne l'état local (désactivé / clé manquante / configuré mais non testé) sans appel fournisseur. /api/chat n'appelle le fournisseur que si ORCHESTRATOR_ENABLED=1 et ORCHESTRATOR_API_KEY sont définis côté serveur, et après confirmation explicite dans le chat. Aucune API puissante gratuite et sans limite n'existe.
- Routes : GET /api/connectors, GET /api/select, POST /api/plan, GET /api/plans, GET /api/chat/status, POST /api/chat, GET /api/connectors/pixverse/balance.
- Tests : `python3 -m unittest discover -s tests` et `node tests/engine.test.mjs`.

## Version 0.3.0 — interface simple (1er janvier 2027)

Accueil = chat seul, comme Muse. Menu ⋯ en haut à droite → Connecteurs : applications disponibles à connecter directement (site officiel), puis bouton « Combiner les outils connectés ». Backend prêt pour un cerveau orchestrateur via API compatible OpenAI (ORCHESTRATOR_API_KEY côté serveur uniquement ; sans clé, réponse honnête 501). Aucune API puissante gratuite et sans limite n'existe.

## Version 0.2.1 — catalogue à jour (1er janvier 2027)

12 outils réels vérifiés avec leurs soldes du 2027-01-01 : PixVerse (3 crédits), Kling AI (10), Snapgen AI (10, vérification bloquante), Pavo AI (2 s), Videogrid AI (1), CapCut (100), Hailuo/Pika/Wan/Runway/Faymas (0), Leonardo (bloqué). Aucune clé API, aucune génération depuis l'application pour le moment.

## Version 0.2.0 — interface chat (31 décembre 2026)

En plus de la v0.1.0, sans rien supprimer :

- **Chat type Muse** : écrire directement sa demande, exemples en un toucher.
- **Bouton +** : importer une image ou une vidéo, lue sur l'appareil seulement
  (aperçu, durée et dimensions affichées, rien n'est envoyé).
- **Création vidéo à partir de texte, ou à partir d'image seulement** :
  le plan est préparé dans le chat et validé par Timon, sans génération.
- **Demande d'autorisation** : « Connecte PixVerse » affiche une carte dans le
  chat ; le bouton ouvre le site officiel pour que Timon autorise lui-même la
  connexion (mot de passe jamais vu par l'application), puis confirmation.

## Version 0.1.0 — première partie (31 décembre 2026)

Ce qui fonctionne réellement :

- **Catalogue** des 5 outils vérifiés le 2026-12-31, avec soldes réels :
  PixVerse connecté (15 crédits), Hailuo connecté (0), Pika connecté (0),
  CapCut connecté (100 crédits affichés, jusqu'à 580 à réclamer, non réclamés),
  Leonardo bloqué sur vérification humaine.
- **Moteur de sélection** : classe les outils par qualité, coût, vitesse ou
  équilibre ; exclut automatiquement les outils bloqués, non connectés ou à
  0 crédit, avec la raison affichée.
- **Pipeline vidéo (plan seulement)** : décompose une instruction en scénario,
  storyboard, scènes de 5 s, voix, synchronisation labiale, musique, montage
  et contrôle qualité ; assigne le meilleur outil et ses remplaçants ; signale
  honnêtement les étapes sans outil disponible. Ne génère rien.
- **Ajout de connecteur** au catalogue de l'appareil (reste « non connecté »
  jusqu'à la connexion réelle).
- **Backend local** (`backend/server.py`, bibliothèque standard Python) :
  `/api/connectors`, `/api/select`, `/api/plan`, `/api/plans` (historique
  SQLite des plans préparés).

Limites honnêtes : les comptes web sont connectés, mais **aucune API
automatique de fournisseur n'est encore configurée**. Cette version choisit
et prépare ; elle ne génère pas encore de vidéo. Les intégrations API
officielles viendront par segments, une par une, après validation de Timon,
avec les clés côté serveur uniquement (variables d'environnement).

## Lancer

Interface seule : ouvrir `index.html` (ou le lien GitHub de la version).

Backend + interface :

```bash
python3 backend/server.py   # http://127.0.0.1:8765
```

## Tests

```bash
python3 -m unittest discover -s tests -v
node tests/engine.test.mjs
```

## Structure

- `index.html`, `assets/` — interface professionnelle mobile et moteur JS
- `data/connectors.json` — catalogue et soldes vérifiés (aucune clé)
- `backend/server.py` — API centrale locale + historique SQLite
- `docs/ARCHITECTURE.md` — architecture complète et segments suivants
- `tests/` — tests du moteur de sélection et du pipeline

## Compatibilité v1 (v0.3.47)

Testé ici : Python 3 (bibliothèque standard seulement, aucune
dépendance à installer), navigateur moderne (Chrome/Android).
Non testé : autres systèmes et navigateurs — compatibilité non
annoncée sans test. Sans clé, sans fournisseur, sans réseau externe
pour le parcours local.

## Cerveau IA (préparé le 2027-01-01)

Choix : **Google Gemini Flash-Lite**, offre gratuite Google AI Studio
(environ 500 requêtes/jour relevées en décembre 2026, limites par
projet, à vérifier dans AI Studio). GitHub Models a été retiré le
30 juillet 2026 ; Groq gratuit est tombé à environ 100 requêtes/jour.

Branchement : déployer `backend/worker.js` sur Cloudflare Workers
(gratuit), ajouter le secret `GEMINI_API_KEY` côté serveur seulement,
puis pointer l'application vers l'adresse du Worker. Aucune clé dans
le code, aucun paiement sans décision de Timon. La recherche web
n'est pas incluse dans l'offre gratuite : ne pas la promettre.
