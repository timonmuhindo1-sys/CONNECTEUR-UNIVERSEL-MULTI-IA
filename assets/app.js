(function () {
  'use strict';
  var E = window.OrchestratorEngine;
  var FALLBACK = [
    {id:'pixverse',name:'PixVerse',country:'Chine',categories:['video_generation','animation'],status:'connected',credits:15,credits_note:'15 crédits restants',quality:8,speed:7,cost:6,limitation:'Compte web connecté. API automatique pas encore configurée.'},
    {id:'hailuo',name:'Hailuo AI',country:'Chine',categories:['video_generation','animation'],status:'connected',credits:0,credits_note:'0 crédit',quality:9,speed:6,cost:8,limitation:'Aucun crédit : exclu automatiquement.'},
    {id:'pika',name:'Pika',country:'États-Unis',categories:['video_generation','animation'],status:'connected',credits:0,credits_note:'0 crédit',quality:8,speed:7,cost:7,limitation:'Aucun crédit : exclu automatiquement.'},
    {id:'capcut',name:'CapCut',country:'Chine',categories:['video_editing','subtitles','animation'],status:'connected',credits:100,credits_note:'100 crédits gratuits affichés, jusqu’à 580 à réclamer (non réclamés)',quality:8,speed:8,cost:3,limitation:'Compte web connecté pour le montage. API automatique pas encore configurée.'},
    {id:'leonardo',name:'Leonardo AI',country:'Australie',categories:['image_generation','animation'],status:'blocked',credits:null,credits_note:'Solde non vérifié : vérification humaine',quality:9,speed:7,cost:6,limitation:'Bloqué : exclu automatiquement.'}
  ];
  var connectors = FALLBACK.slice();
  try {
    var saved = JSON.parse(localStorage.getItem('cu_custom_connectors') || '[]');
    if (Array.isArray(saved)) connectors = connectors.concat(saved);
  } catch (e) { /* stockage indisponible : catalogue de base seulement */ }

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function $(id){return document.getElementById(id);}

  function fillCategories(select, withAll) {
    select.innerHTML = (withAll ? '<option value="">Toutes les catégories</option>' : '') +
      Object.keys(E.CATEGORIES).map(function(k){return '<option value="'+k+'">'+esc(E.CATEGORIES[k])+'</option>';}).join('');
  }
  fillCategories($('filterCategory'), true);
  fillCategories($('taskCategory'), false);
  fillCategories($('newCategory'), false);

  function statusBadge(c){
    if (c.status==='blocked') return '<span class="badge bad">Bloqué</span>';
    if (c.status!=='connected') return '<span class="badge warn">Non connecté</span>';
    if (!c.credits) return '<span class="badge warn">Connecté, 0 crédit</span>';
    return '<span class="badge ok">Connecté</span>';
  }

  function renderStats(){
    var connected = connectors.filter(function(c){return c.status==='connected';}).length;
    var usable = connectors.filter(function(c){return E.isEligible(c,null);}).length;
    var credits = connectors.reduce(function(sum,c){return sum+(c.credits||0);},0);
    $('stats').innerHTML =
      '<div class="card"><b>'+connectors.length+'</b><span>outils au catalogue</span></div>'+
      '<div class="card"><b>'+connected+'</b><span>comptes connectés</span></div>'+
      '<div class="card"><b>'+usable+'</b><span>utilisables (avec crédits)</span></div>'+
      '<div class="card"><b>'+credits+'</b><span>crédits connus au total</span></div>';
  }

  function renderCatalogue(){
    var q = $('search').value.toLowerCase(), cat = $('filterCategory').value, st = $('filterStatus').value;
    var list = connectors.filter(function(c){
      return (!q || c.name.toLowerCase().indexOf(q)>-1) &&
             (!cat || c.categories.indexOf(cat)>-1) &&
             (!st || c.status===st);
    });
    $('catalogue').innerHTML = list.length ? list.map(function(c){
      return '<article class="tool"><h3>'+esc(c.name)+statusBadge(c)+'</h3>'+
        '<p class="meta">'+esc(c.country||'Pays non indiqué')+' — '+
        c.categories.map(function(k){return esc(E.CATEGORIES[k]||k);}).join(', ')+'</p>'+
        '<p class="credits">'+esc(c.credits_note || ((c.credits==null?'Crédits non vérifiés':c.credits+' crédits')))+'</p>'+
        '<p class="limit">'+esc(c.limitation||'')+'</p></article>';
    }).join('') : '<p class="meta">Aucun outil ne correspond à ce filtre.</p>';
  }

  function render(){ renderStats(); renderCatalogue(); }
  ['search','filterCategory','filterStatus'].forEach(function(id){
    $(id).addEventListener('input', renderCatalogue);
    $(id).addEventListener('change', renderCatalogue);
  });

  $('runSelection').addEventListener('click', function(){
    var cat = $('taskCategory').value, prio = $('priority').value;
    var r = E.rank(connectors, cat, prio);
    var html = '<div class="result"><h3>'+esc(E.CATEGORIES[cat])+'</h3>';
    if (r.eligible.length) {
      html += '<p>Meilleur outil : <strong>'+esc(r.eligible[0].connector.name)+'</strong> ('+
        r.eligible[0].connector.credits+' crédits, score '+r.eligible[0].score+')</p><ol>'+
        r.eligible.map(function(e){return '<li>'+esc(e.connector.name)+' — score '+e.score+', '+e.connector.credits+' crédits</li>';}).join('')+'</ol>';
    } else {
      html += '<p>Aucun outil utilisable pour cette tâche avec les crédits actuels. Rien ne sera généré.</p>';
    }
    if (r.excluded.length) {
      html += '<p class="excluded">Exclus automatiquement :</p><ul>'+
        r.excluded.map(function(e){return '<li>'+esc(e.connector.name)+' : '+esc(e.reason)+'</li>';}).join('')+'</ul>';
    }
    $('selectionResult').innerHTML = html + '</div>';
  });

  $('runPlan').addEventListener('click', function(){
    var plan = E.planVideo(connectors, {
      prompt: $('prompt').value,
      duration: parseInt($('duration').value, 10) || 45,
      priority: $('priority').value
    });
    try { localStorage.setItem('cu_last_plan', JSON.stringify(plan)); } catch(e){}
    var html = '<div class="result"><h3>Plan préparé — rien n’a été généré</h3>'+
      '<p class="meta">Durée : '+plan.durationSeconds+' s, '+plan.scenes+' scènes de '+plan.sceneSeconds+' s.</p><ol>'+
      plan.steps.map(function(s){
        return '<li><strong>'+esc(s.label)+'</strong> : '+
          (s.tool ? esc(s.tool)+' ('+s.toolCredits+' crédits connus)' +
            (s.fallbacks.length ? ' — remplaçant : '+s.fallbacks.map(esc).join(', ') : '')
                  : '<span class="excluded">aucun outil disponible</span>')+
          '<br><span class="meta">'+esc(s.note)+'</span></li>';
      }).join('')+'</ol>'+
      (plan.readyToGenerate
        ? '<p>Toutes les étapes ont un outil. La génération attendra vos instructions.</p>'
        : '<p class="excluded">Étapes sans outil disponible : '+plan.blockedSteps.map(esc).join(' ; ')+'.</p>')+
      '<p class="meta">'+esc(plan.creditGuard)+'</p></div>';
    $('planResult').innerHTML = html;
  });

  $('addForm').addEventListener('submit', function(ev){
    ev.preventDefault();
    var name = $('newName').value.trim(); if (!name) return;
    var c = { id:'custom-'+Date.now(), name:name, country:$('newCountry').value.trim(),
      categories:[$('newCategory').value], status:'not_connected',
      credits: parseInt($('newCredits').value,10)||0,
      credits_note:'Ajouté manuellement, connexion à faire',
      quality:5, speed:5, cost:5,
      limitation:'Pas encore connecté : exclu du choix automatique jusqu’à la connexion réelle.' };
    connectors.push(c);
    try {
      var saved = JSON.parse(localStorage.getItem('cu_custom_connectors')||'[]');
      saved.push(c); localStorage.setItem('cu_custom_connectors', JSON.stringify(saved));
    } catch(e){}
    $('addMessage').textContent = name + ' ajouté au catalogue de cet appareil. Il reste à le connecter pour de vrai.';
    ev.target.reset(); $('newCredits').value = 0;
    render();
  });

  // ---- Chat type Muse : écrire, importer avec +, demander une connexion ----
  var attachment = null; // {file, url, kind}
  var chatBox = $('chatMessages');

  function addMsg(who, html) {
    var div = document.createElement('div');
    div.className = 'msg ' + who;
    div.innerHTML = html;
    chatBox.appendChild(div);
    div.scrollIntoView({ behavior: 'smooth', block: 'end' });
    return div;
  }

  addMsg('app', 'Bonjour Timon. Écrivez votre demande ici, ou touchez <strong>+</strong> pour importer une image ou une vidéo.' +
    '<br><button type="button" class="chip" data-chip="Crée une vidéo de 45 secondes : une petite grenouille poursuivie par un loup, style néon, sans voix parlée">Créer une vidéo de 45 secondes</button>' +
    '<button type="button" class="chip" data-chip="Connecte PixVerse">Connecter PixVerse</button>');
  chatBox.addEventListener('click', function (ev) {
    var chip = ev.target.closest('[data-chip]');
    if (chip) { $('chatInput').value = chip.getAttribute('data-chip'); sendChat(); }
  });

  $('attachButton').addEventListener('click', function () { $('attachInput').click(); });
  $('attachInput').addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) return;
    var kind = file.type.indexOf('video') === 0 ? 'video' : 'image';
    attachment = { file: file, url: URL.createObjectURL(file), kind: kind };
    $('attachmentPreview').innerHTML =
      (kind === 'video'
        ? '<video src="' + attachment.url + '" controls muted playsinline></video>'
        : '<img src="' + attachment.url + '" alt="Image importée">') +
      '<p class="meta">' + esc(file.name) + ' — lu sur votre téléphone seulement, rien n’est envoyé.</p>';
    if (kind === 'image') $('chatMode').value = 'image';
    var probe = document.createElement(kind === 'video' ? 'video' : 'img');
    probe.onloadedmetadata = probe.onload = function () {
      var info = kind === 'video'
        ? 'Vidéo lue : ' + Math.round(probe.duration || 0) + ' secondes, ' +
          probe.videoWidth + '×' + probe.videoHeight + '. Dites-moi quoi en faire : la modifier, ou créer une vidéo à partir d’elle.'
        : 'Image lue : ' + probe.naturalWidth + '×' + probe.naturalHeight +
          '. Écrivez l’instruction, je préparerai la vidéo à partir de cette image seulement.';
      addMsg('app', esc(info));
    };
    probe.src = attachment.url;
  });

  function authCard(intent) {
    var c = intent.connector;
    var url = c ? E.PROVIDER_URLS[c.id] : null;
    var status = c
      ? (c.status === 'connected'
          ? 'Déjà connecté. Crédits connus : ' + (c.credits === null ? 'non vérifiés' : c.credits) + '.'
          : 'Pas encore connecté (' + c.status + ').')
      : 'Application pas encore au catalogue.';
    var div = addMsg('app',
      '<strong>Demande d’autorisation — ' + esc(intent.name) + '</strong><br>' + esc(status) +
      '<br>Touchez le bouton pour ouvrir le site officiel et autoriser la connexion vous-même. ' +
      'Je ne vois jamais votre mot de passe.' +
      '<div class="authcard">' +
      (url
        ? '<button type="button" data-auth-open="' + esc(url) + '">Autoriser la connexion à ' + esc(intent.name) + '</button>'
        : '<p class="meta">Site officiel non connu pour cette application : ajoutez-la d’abord au catalogue ci-dessous, puis je préparerai sa connexion.</p>') +
      '<button type="button" data-auth-done="1">J’ai terminé l’autorisation</button></div>');
    div.addEventListener('click', function (ev) {
      var open = ev.target.closest('[data-auth-open]');
      if (open) {
        window.open(open.getAttribute('data-auth-open'), '_blank');
        addMsg('app', 'Site officiel ouvert. Connectez-vous là-bas, puis revenez ici et touchez « J’ai terminé l’autorisation ».');
      }
      if (ev.target.closest('[data-auth-done]')) {
        if (c && c.status !== 'connected') {
          c.status = 'connected';
          c.limitation = 'Connexion confirmée par Timon le ' + new Date().toLocaleDateString('fr-FR') +
            '. API automatique pas encore configurée : pas encore de génération depuis cette application.';
          render();
        }
        addMsg('app', 'Merci Timon, connexion à ' + esc(intent.name) + ' notée. ' +
          'Limite honnête : l’API automatique n’est pas encore configurée, donc je prépare et je choisis les outils ici, ' +
          'mais je ne génère pas encore directement dans ' + esc(intent.name) + ' depuis cette page. Aucun crédit dépensé.');
      }
    });
  }

  function videoPlan(intent) {
    var mode = $('chatMode').value;
    if (mode === 'image' && (!attachment || attachment.kind !== 'image')) {
      addMsg('app', 'Mode « image seulement » choisi, mais aucune image importée. Touchez <strong>+</strong> et choisissez une image, puis renvoyez votre instruction.');
      return;
    }
    var plan = E.planVideo(connectors, { prompt: intent.prompt, duration: intent.duration, priority: $('priority').value });
    try { localStorage.setItem('cu_last_plan', JSON.stringify(plan)); } catch (e) {}
    var lines = plan.steps.map(function (s) {
      return '• ' + s.label + ' : ' + (s.tool ? s.tool : 'aucun outil disponible');
    }).join('<br>');
    var div = addMsg('app',
      '<strong>Plan préparé — rien n’a été généré, aucun crédit dépensé.</strong><br>' +
      (mode === 'image' ? 'À partir de votre image importée seulement.<br>' : 'À partir de votre texte.<br>') +
      'Durée : ' + plan.durationSeconds + ' s, ' + plan.scenes + ' scènes.<br>' + lines +
      (plan.readyToGenerate ? '' : '<br><span class="excluded">Étapes sans outil disponible : ' +
        esc(plan.blockedSteps.join(' ; ')) + '.</span>') +
      '<div class="authcard"><button type="button" data-plan-ok="1">Je valide ce plan</button>' +
      '<button type="button" data-plan-edit="1">Modifier mon instruction</button></div>');
    div.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-plan-ok]')) {
        addMsg('app', 'Plan validé et gardé. Limite honnête : la génération automatique attend la première vraie intégration API ' +
          '(segment suivant, un fournisseur à la fois). Je ne dépenserai aucun crédit sans votre confirmation au moment de générer.');
      }
      if (ev.target.closest('[data-plan-edit]')) $('chatInput').focus();
    });
  }

  function sendChat() {
    var text = $('chatInput').value.trim();
    if (!text && !attachment) return;
    var html = esc(text);
    if (attachment) {
      html += attachment.kind === 'video'
        ? '<video src="' + attachment.url + '" controls muted playsinline></video>'
        : '<img src="' + attachment.url + '" alt="Image importée">';
    }
    addMsg('user', html || '(fichier importé)');
    $('chatInput').value = '';
    var intent = E.parseIntent(text, connectors);
    if (intent.type === 'connect') authCard(intent);
    else if (intent.type === 'video' || attachment) videoPlan(intent.type === 'video' ? intent : { prompt: text, duration: 45 });
    else addMsg('app', 'Bien reçu. Je peux préparer une création vidéo (texte ou image), ou vous envoyer une demande d’autorisation pour connecter une application. Écrivez par exemple : « Crée une vidéo de 45 secondes… » ou « Connecte CapCut ».');
  }
  $('sendButton').addEventListener('click', sendChat);
  $('chatInput').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); sendChat(); }
  });

  // Catalogue officiel du dépôt quand il est accessible (même origine).
  if (window.fetch) {
    fetch('data/connectors.json').then(function(r){ return r.ok ? r.json() : null; })
      .then(function(data){
        if (data && Array.isArray(data.connectors)) {
          var custom = connectors.filter(function(c){return String(c.id).indexOf('custom-')===0;});
          connectors = data.connectors.concat(custom);
          render();
        }
      }).catch(function(){ /* version intégrée déjà affichée */ });
  }
  render();
})();
