# Architecture — Connecteur Universel et moteur d'orchestration multi-IA

## Principe

Un cerveau central qui comprend la demande, la décompose en tâches, choisit
automatiquement le meilleur outil disponible pour chaque tâche (qualité,
rapidité, coût, crédits réels), combine les résultats, et reprend au point
d'échec avec un remplaçant compatible — sans jamais contourner les
restrictions des fournisseurs ni dépenser un crédit sans autorisation.

## Couches

1. **Catalogue de connecteurs** (`data/connectors.json`, puis base de données) :
   chaque fournisseur, de n'importe quel pays, est décrit par ses catégories
   (vidéo, image, voix, synchronisation labiale, musique, texte, code…),
   son état de connexion, ses crédits vérifiés, ses limites et son mode
   d'intégration (`web_account`, `official_api`, `sdk`, `plugin`).
   Ajouter un outil = ajouter une fiche, sans reconstruire l'application.
2. **Moteur de sélection** (`assets/engine.js`, `backend/server.py`) :
   éligibilité stricte (connecté + catégorie + crédits > 0), score selon la
   priorité, remplaçants classés, raisons d'exclusion explicites.
3. **Pipeline** : décomposition en étapes (scénario → storyboard → scènes →
   voix → lèvres → musique → montage → contrôle qualité), chaque étape
   assignée à un outil, reprise à l'étape échouée, jamais de recommencement
   complet inutile.
4. **Interface** : tableau de bord, catalogue filtrable, sélection, plan,
   ajout de connecteur. Aucun bouton décoratif : chaque bouton fait ce qu'il dit.
5. **Backend / API centrale** : endpoints JSON, historique SQLite des plans.
   Évolutions prévues : file d'attente de tâches asynchrones, authentification,
   coffre de clés côté serveur (variables d'environnement / gestionnaire de
   secrets), plugins de connecteurs.

## Sécurité

- Aucune clé API dans le code, le navigateur ou le dépôt GitHub.
- Les clés futures vivent côté serveur uniquement.
- Utilisation des quotas uniquement de manière autorisée et transparente.
- Un service sans intégration officielle accessible est marqué comme tel,
  avec sa limitation écrite dans le catalogue.

## Segments de développement

- **v0.1.0 (fait, 2026-12-31)** : catalogue réel, moteur de sélection,
  pipeline en mode plan, interface mobile, backend local, tests.
- **v0.2.0 (fait, 2026-12-31)** : interface chat type Muse (bouton +,
  import image/vidéo lu localement, texte ou image vers vidéo en mode plan,
  carte de demande d'autorisation ouvrant le site officiel du fournisseur).
- **Segment suivant** : première intégration API officielle réelle (un fournisseur,
  choisi avec Timon), avec garde-crédits et confirmation avant chaque dépense.
- **Segment 3** : file d'attente, reprise automatique sur remplaçant,
  historique des productions et des coûts.
- **Segment 4** : voix, synchronisation labiale, musique, sous-titres,
  contrôle qualité automatique du résultat.
- **Segment 5** : authentification, administration, plugins, catalogue élargi
  (services chinois, asiatiques, européens, américains… selon les API
  réellement accessibles).

Chaque segment est testé avant d'être déclaré fonctionnel, et les fonctions
déjà opérationnelles ne sont jamais supprimées lors des mises à jour.


## Segments v0.3 (2027-01-01)
- v0.3.0 interface simple : chat seul, menu ⋯, panneau Connecteurs, combinaison en mode plan.
- v0.3.1–v0.3.2 vérification PixVerse lecture seule + état API affiché + garde de faisabilité (solde vs minimum réel).
- v0.3.3–v0.3.4 apparence claire type Muse + historique local (médias jamais conservés).
- v0.3.5–v0.3.7 chat relié au cerveau, réponses honnêtes, autorisation explicite, confirmation avant envoi.
- v0.3.8 effacement de l'historique local avec confirmation.
- v0.3.9 état local du cerveau (désactivé / clé manquante / configuré non testé), aucun appel fournisseur pour l'établir.
- Limites : aucune génération automatique, aucune clé dans le code, crédits API PixVerse séparés et payants, aucun outil vidéo faisable avec les soldes du 2027-01-01.
