// Moteur de sélection et pipeline — logique pure, testable, sans aucun appel réseau.
// Règles dures : un outil bloqué, non connecté ou à 0 crédit n'est JAMAIS choisi.
// Aucune génération n'est déclenchée ici : ce moteur prépare des plans seulement.
(function (root) {
  'use strict';

  var CATEGORIES = {
    video_generation: 'Génération vidéo',
    video_editing: 'Montage vidéo',
    image_generation: 'Création d’images',
    animation: 'Animation',
    voice: 'Voix',
    lipsync: 'Synchronisation labiale',
    music: 'Musique',
    subtitles: 'Sous-titres',
    text: 'Texte / scénario',
    code: 'Développement logiciel'
  };

  function isEligible(connector, category) {
    if (!connector || connector.status !== 'connected') return false;
    if (category && connector.categories.indexOf(category) === -1) return false;
    if (connector.credits === null || connector.credits === undefined) return false;
    if (connector.credits <= 0) return false;
    return true;
  }

  function exclusionReason(connector, category) {
    if (connector.status === 'blocked') return 'bloqué (vérification humaine)';
    if (connector.status !== 'connected') return 'non connecté';
    if (category && connector.categories.indexOf(category) === -1) return 'ne fait pas cette tâche';
    if (connector.credits === null || connector.credits === undefined) return 'crédits non vérifiés';
    if (connector.credits <= 0) return '0 crédit';
    return null;
  }

  // priority: 'quality' | 'cost' | 'speed' | 'balanced'
  function score(connector, priority) {
    var q = connector.quality || 0, s = connector.speed || 0, c = connector.cost || 0;
    var creditBonus = Math.min(connector.credits || 0, 100) / 100; // 0..1
    if (priority === 'quality') return q * 3 + s + (10 - c) * 0.5 + creditBonus;
    if (priority === 'cost') return (10 - c) * 3 + q + creditBonus;
    if (priority === 'speed') return s * 3 + q + creditBonus;
    return q * 2 + s + (10 - c) + creditBonus; // balanced
  }

  function rank(connectors, category, priority) {
    var eligible = [], excluded = [];
    connectors.forEach(function (c) {
      var reason = exclusionReason(c, category);
      if (reason) excluded.push({ connector: c, reason: reason });
      else eligible.push({ connector: c, score: Math.round(score(c, priority) * 10) / 10 });
    });
    eligible.sort(function (a, b) { return b.score - a.score; });
    return { eligible: eligible, excluded: excluded };
  }

  // Plan vidéo : décompose, assigne le meilleur outil par étape et ses remplaçants.
  // N'exécute rien et ne dépense aucun crédit.
  function planVideo(connectors, options) {
    var prompt = (options && options.prompt || '').trim();
    var duration = Math.max(5, Math.min(600, (options && options.duration) || 45));
    var sceneSeconds = 5;
    var scenes = Math.ceil(duration / sceneSeconds);
    var priority = (options && options.priority) || 'balanced';

    var stepsDef = [
      { id: 'scenario', label: 'Scénario', category: 'text' },
      { id: 'storyboard', label: 'Storyboard / images des scènes', category: 'image_generation' },
      { id: 'scenes', label: 'Génération des ' + scenes + ' scènes (' + sceneSeconds + ' s chacune)', category: 'video_generation' },
      { id: 'voice', label: 'Voix', category: 'voice' },
      { id: 'lipsync', label: 'Synchronisation labiale', category: 'lipsync' },
      { id: 'music', label: 'Musique autorisée', category: 'music' },
      { id: 'editing', label: 'Montage, transitions et sous-titres', category: 'video_editing' },
      { id: 'quality', label: 'Contrôle qualité final', category: null }
    ];

    var steps = stepsDef.map(function (def) {
      if (!def.category) {
        return { id: def.id, label: def.label, category: null, tool: null, fallbacks: [],
                 note: 'Vérification par Tristan avant livraison : cohérence, lèvres, résolution.' };
      }
      var r = rank(connectors, def.category, priority);
      var tool = r.eligible.length ? r.eligible[0].connector : null;
      return {
        id: def.id, label: def.label, category: def.category,
        tool: tool ? tool.name : null,
        toolCredits: tool ? tool.credits : null,
        fallbacks: r.eligible.slice(1).map(function (e) { return e.connector.name; }),
        note: tool
          ? 'Outil choisi automatiquement. Remplaçant(s) prêt(s) si limite ou échec.'
          : 'Aucun outil disponible avec crédits pour cette étape : à connecter avant génération.'
      };
    });

    var blockedSteps = steps.filter(function (s) { return s.category && !s.tool; })
                            .map(function (s) { return s.label; });

    return {
      prompt: prompt,
      durationSeconds: duration,
      scenes: scenes,
      sceneSeconds: sceneSeconds,
      priority: priority,
      steps: steps,
      readyToGenerate: blockedSteps.length === 0,
      blockedSteps: blockedSteps,
      creditGuard: 'Aucune génération et aucun crédit dépensé sans les instructions de Timon.'
    };
  }

  var api = { CATEGORIES: CATEGORIES, isEligible: isEligible, exclusionReason: exclusionReason,
              score: score, rank: rank, planVideo: planVideo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OrchestratorEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
