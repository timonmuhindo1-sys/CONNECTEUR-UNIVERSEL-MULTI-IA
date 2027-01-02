(function () {
  'use strict';
  var E = window.OrchestratorEngine;
  var FALLBACK = [
    {id:'pixverse',name:'PixVerse',country:'Chine',categories:['video_generation','animation'],status:'connected',credits:3,credits_note:'3 crédits restants le 2027-01-01',quality:8,speed:7,cost:6,limitation:'Compte web connecté. API automatique pas encore configurée.'},
    {id:'hailuo',name:'Hailuo AI',country:'Chine',categories:['video_generation','animation'],status:'connected',credits:0,credits_note:'0 crédit',quality:9,speed:6,cost:8,limitation:'Aucun crédit : exclu automatiquement.'},
    {id:'pika',name:'Pika',country:'États-Unis',categories:['video_generation','animation'],status:'connected',credits:0,credits_note:'0 crédit',quality:8,speed:7,cost:7,limitation:'Aucun crédit : exclu automatiquement.'},
    {id:'capcut',name:'CapCut',country:'Chine',categories:['video_editing','subtitles','animation'],status:'connected',credits:100,credits_note:'100 crédits gratuits affichés, jusqu’à 580 à réclamer (non réclamés)',quality:8,speed:8,cost:3,limitation:'Compte web connecté pour le montage. API automatique pas encore configurée.'},
    {id:'leonardo',name:'Leonardo AI',country:'Australie',categories:['image_generation','animation'],status:'blocked',credits:null,credits_note:'Solde non vérifié : vérification humaine',quality:9,speed:7,cost:6,limitation:'Bloqué : exclu automatiquement.'}
  ];
  try {
    if (!localStorage.getItem('cu_data_version')) {
      var bak0 = localStorage.getItem('cu_conversations');
      if (bak0) localStorage.setItem('cu_backup_before_v1', bak0);
      localStorage.setItem('cu_data_version', '1');
    }
  } catch(e) {}
  var connectors = FALLBACK.slice();
  try {
    var saved = JSON.parse(localStorage.getItem('cu_custom_connectors') || '[]');
    if (Array.isArray(saved)) connectors = connectors.concat(saved);
  } catch (e) { /* stockage indisponible : catalogue de base seulement */ }

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function md(t){
    var parts = String(t).split(/```/);
    return parts.map(function(part, i){
      if (i % 2 === 1) {
        var code = part.replace(/^[^\n]*\n/, '');
        return '<div class="codeblock"><button type="button" data-copy="' +
          encodeURIComponent(code) + '">Copier</button><pre>' + esc(code) + '</pre></div>';
      }
      return part.split(/\n{2,}/).map(function(p){
        p = p.trim(); if (!p) return '';
        var ls = p.split('\n');
        if (ls.every(function(l){ return /^[-*] /.test(l.trim()); })) {
          return '<ul>' + ls.map(function(l){ return '<li>' + esc(l.trim().slice(2)) + '</li>'; }).join('') + '</ul>';
        }
        return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>';
      }).join('');
    }).join('');
  }
  function $(id){return document.getElementById(id);}


  function statusBadge(c){
    if (c.status==='blocked') return '<span class="badge bad">Bloqué</span>';
    if (c.status!=='connected') return '<span class="badge warn">Non connecté</span>';
    if (!c.credits) return '<span class="badge warn">Connecté, 0 crédit</span>';
    return '<span class="badge ok">Connecté</span>';
  }


  function renderCatalogue(){
    $('catalogue').innerHTML = connectors.map(function(c){
      var url = E.PROVIDER_URLS[c.id];
      return '<article class="tool"><h3>'+esc(c.name)+statusBadge(c)+'</h3>'+
         '<p class="credits">API : '+(c.id==='pixverse' ? '<span id="pixverseApiStatus">non connectée (vérification…)</span>' : 'non connectée')+'</p>'+'<p class="credits">'+esc(c.credits_note || ((c.credits==null?'Crédits non vérifiés':c.credits+' crédits')))+'</p>'+
        (url ? '<button type="button" data-connect="'+esc(url)+'">Connecter '+esc(c.name)+'</button>' : '')+
        '</article>';
    }).join('');
  }

  function renderFeasibility(){
    var box = $('feasibility'); if (!box) return;
    var video = connectors.filter(function(c){ return c.kind === 'video' || c.min_credits; });
    var feasible = video.filter(function(c){
      return c.status === 'connected' && c.credits != null && c.min_credits != null && c.credits >= c.min_credits;
    });
    box.innerHTML = '<div class="tool"><h3>Objectif : 20 vidéos par jour</h3>' +
      '<p class="credits">Outils vidéo faisables avec les soldes vérifiés : ' + feasible.length + ' sur ' + video.length + '.</p>' +
      '<p class="credits"><strong>Faisabilité non calculable</strong> : le coût complet par vidéo et le renouvellement des crédits de chaque fournisseur ne sont pas connus. ' +
      'Aucune garantie de 20 vidéos par jour. Les limites se renouvellent selon chaque fournisseur, pas dans cette application.</p></div>';
  }
  function render(){ renderCatalogue(); renderFeasibility(); }


  // ---- Chat type Muse : écrire, importer avec +, demander une connexion ----
  var attachments = []; // {file, url, kind}
  var chatBox = $('chatMessages');

  var conversations = [], activeId = null, history = [];
  try { conversations = JSON.parse(localStorage.getItem('cu_conversations') || '[]'); } catch(e) { conversations = []; }
  if (!Array.isArray(conversations) || !conversations.length) {
    var old = [];
    try { old = JSON.parse(localStorage.getItem('cu_chat_history') || '[]'); } catch(e) { old = []; }
    conversations = [{ id: 'c' + Date.now(), title: 'Conversation 1', history: Array.isArray(old) ? old : [] }];
  }
  activeId = localStorage.getItem('cu_active_conversation') || conversations[0].id;
  if (!conversations.some(function(c){ return c.id === activeId; })) activeId = conversations[0].id;
  history = conversations.filter(function(c){ return c.id === activeId; })[0].history || [];
  function saveConversations(){
    var cur = conversations.filter(function(c){ return c.id === activeId; })[0];
    if (cur) cur.history = history;
    try {
      localStorage.setItem('cu_conversations', JSON.stringify(conversations));
      localStorage.setItem('cu_active_conversation', activeId);
    } catch(e) { addMsg('app', 'Stockage local plein ou indisponible : rien n’a été supprimé. Exportez un arbre depuis le menu ⋯ pour sauvegarder.'); }
    renderConversationList();
  }
  function renderConversationList(){
    var box = $('conversationList'); if (!box) return;
    box.innerHTML = conversations.slice().sort(function(a,b){ return ((b.pinned?1:0)-(a.pinned?1:0)) || ((a.archived?1:0)-(b.archived?1:0)); }).map(function(c){
      return '<div class="convrow"><button type="button" data-conv="' + esc(c.id) + '">' +
        (c.id === activeId ? '● ' : '') + esc(c.title) +
        (c.parentId ? ' ↳ branche' : '') + (c.archived ? ' (archivée)' : '') + (c.tags && c.tags.length ? ' [' + esc(c.tags.join(', ')) + ']' : '') + '</button>' +
        '<button type="button" data-rename="' + esc(c.id) + '" aria-label="Renommer">✎</button>' +
        '<button type="button" data-tag="' + esc(c.id) + '" aria-label="Étiquettes">#</button>' +
        '<button type="button" data-pin="' + esc(c.id) + '" aria-label="Épingler">' + (c.pinned ? '★' : '☆') + '</button>' +
        '<button type="button" data-archive="' + esc(c.id) + '" aria-label="Archiver">' + (c.archived ? '↩' : '▾') + '</button>' +
        '<button type="button" data-delete="' + esc(c.id) + '" aria-label="Supprimer">✕</button></div>';
    }).join('');
  }
  function addMsg(who, html, save) {
    var div = document.createElement('div');
    div.className = 'msg ' + who;
    div.innerHTML = html + '<div class="msgactions">' +
       '<button type="button" data-copy-msg="1">Copier</button><button type="button" data-fav-msg="1">Favori</button>' +
      (who === 'user' ? '<button type="button" data-reuse-msg="1">Reprendre</button><button type="button" data-edit-msg="1">Modifier</button>' : '') +
      '</div>';
    chatBox.appendChild(div);
    div.scrollIntoView({ behavior: 'smooth', block: 'end' });
    if (save !== false && html.indexOf('data-chip') === -1 && html.indexOf('authcard') === -1) {
      var safe = html.replace(/<(img|video)[\s\S]*?(?:>|<\/video>)/g, '[média local joint, non conservé]');
      history.push({ who: who, html: safe });
      history = history.slice(-60);
      saveConversations();
    }
    return div;
  }
  history.forEach(function(m){ addMsg(m.who, m.html, false); });
  renderConversationList();

  if (!history.length) addMsg('app', 'Bonjour Timon. Écrivez votre demande ici, ou touchez <strong>+</strong> pour importer une image ou une vidéo.');
  chatBox.addEventListener('click', function (ev) {
    function copyText(txt, btn){
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function(){ btn.textContent = 'Copié'; },
          function(){ btn.textContent = 'Copie refusée'; });
      } else { btn.textContent = 'Copie refusée'; }
    }
    var fv = ev.target.closest('[data-fav-msg]');
    if (fv) {
      var favs = [];
      try { favs = JSON.parse(localStorage.getItem('cu_favorites') || '[]'); } catch(e) {}
      favs.push({ conversationId: activeId, text: fv.closest('.msg').innerText.replace(/Copier|Favori|Reprendre|Modifier/g, '').trim().slice(0, 500) });
      try { localStorage.setItem('cu_favorites', JSON.stringify(favs.slice(-50))); } catch(e) {}
      fv.textContent = 'Enregistré';
      return;
    }
    var cm = ev.target.closest('[data-copy-msg]');
    if (cm) { copyText(cm.closest('.msg').innerText.replace(/Copier|Reprendre/g, '').trim(), cm); return; }
    var em = ev.target.closest('[data-edit-msg]');
    if (em) {
      var msgEl = em.closest('.msg');
      var idx = Array.prototype.indexOf.call(chatBox.children, msgEl);
      var text = msgEl.innerText.replace(/Copier|Reprendre|Modifier/g, '').trim();
      saveConversations();
      var cur2 = conversations.filter(function(c){ return c.id === activeId; })[0];
      var before = history.slice(0, Math.max(0, idx));
      var branch = { id: 'c' + Date.now(), title: (cur2 ? cur2.title : 'Conversation') + ' (branche)', history: before, parentId: activeId };
      conversations.push(branch); activeId = branch.id; history = branch.history;
      try {
        var drafts3 = JSON.parse(localStorage.getItem('cu_drafts') || '{}');
        drafts3[activeId] = text;
        localStorage.setItem('cu_drafts', JSON.stringify(drafts3));
      } catch(e) {}
      chatBox.innerHTML = '';
      history.forEach(function(m){ addMsg(m.who, m.html, false); });
      saveConversations(); restoreDraft();
      addMsg('app', 'Branche créée. Modifiez votre texte puis envoyez quand vous voulez. Le fil d’origine est intact.', false);
      return;
    }
    var rm2 = ev.target.closest('[data-reuse-msg]');
    if (rm2) {
      $('chatInput').value = rm2.closest('.msg').innerText.replace(/Copier|Reprendre/g, '').trim();
      $('chatInput').focus(); return;
    }
    var cp = ev.target.closest('[data-copy]');
    if (cp) { copyText(decodeURIComponent(cp.getAttribute('data-copy')), cp); return; }
    var chip = ev.target.closest('[data-chip]');
    if (chip) { $('chatInput').value = chip.getAttribute('data-chip'); sendChat(); }
  });

  $('attachButton').addEventListener('click', function () { $('attachInput').click(); });
  function renderAttachments(){
    $('attachmentPreview').innerHTML = attachments.map(function(a, i){
      return '<div class="attachitem">' +
        (a.kind === 'video'
          ? '<video src="' + a.url + '" controls muted playsinline></video>'
          : '<img src="' + a.url + '" alt="Image importée">') +
        '<p class="meta">' + esc(a.file.name) + ' — sur votre téléphone seulement, rien n’est envoyé.</p>' +
        '<button type="button" data-remove-attach="' + i + '">Retirer</button></div>';
    }).join('') + (attachments.length > 1
      ? '<button type="button" data-clear-attach="1">Tout retirer</button>' : '');
  }
  function clearAttachments(){
    attachments.forEach(function(a){ URL.revokeObjectURL(a.url); });
    attachments = []; renderAttachments();
  }
  $('attachmentPreview').addEventListener('click', function(ev){
    var rm = ev.target.closest('[data-remove-attach]');
    if (rm) {
      var a = attachments.splice(Number(rm.getAttribute('data-remove-attach')), 1)[0];
      if (a) URL.revokeObjectURL(a.url);
      renderAttachments(); return;
    }
    if (ev.target.closest('[data-clear-attach]')) clearAttachments();
  });
  function addFiles(list) {
    var files = Array.prototype.slice.call(list || []);
    if (!files.length) return;
    files.forEach(function(file){
      var kind = file.type.indexOf('video') === 0 ? 'video' : (file.type.indexOf('image') === 0 ? 'image' : 'doc');
      attachments.push({ file: file, url: URL.createObjectURL(file), kind: kind });
      if (kind === 'image') $('chatMode').value = 'image';
    });
    renderAttachments();
    addMsg('app', attachments.length + ' média(s) joint(s), prévisualisé(s) sur votre téléphone seulement. ' +
      'Le plan reposera sur le texte que vous écrivez ; aucun média n’est envoyé ni conservé. Dites-moi quoi en faire.');
  }
  $('attachInput').addEventListener('change', function () {
    addFiles(this.files);
    this.value = '';
  });
  document.addEventListener('paste', function(ev){
    var files = ev.clipboardData && ev.clipboardData.files;
    if (files && files.length) { ev.preventDefault(); addFiles(files); }
  });
  ['dragover','dragleave','drop'].forEach(function(name){
    document.addEventListener(name, function(ev){
      ev.preventDefault();
      if (name === 'drop' && ev.dataTransfer) addFiles(ev.dataTransfer.files);
    });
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
        : '<p class="meta">Site officiel non connu pour cette application : je préparerai sa connexion dans le panneau Connecteurs (menu ⋯ en haut à droite).</p>') +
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



  function tryCalc(text){ var m=text.match(/^[\s\d+\-*/().,%]+$/); if(!m||!/[+\-*/]/.test(text)) return null;
    try{ var v=Function('return ('+text.replace(/,/g,'.')+')')(); return (typeof v==='number'&&isFinite(v))?String(v):null; }catch(e){return null;} }
  function dailyQuota(){ var now=Date.now(); var q; try{q=JSON.parse(localStorage.getItem('cu_daily_quota')||'null')}catch(e){q=null}
    if(!q||now-q.start>=24*60*60*1000){q={start:now,used:0,limit:20};localStorage.setItem('cu_daily_quota',JSON.stringify(q));}
    return q; }
  function videoPlan(intent) {
    var mode = $('chatMode').value;
    if (mode === 'image' && (!attachment || attachment.kind !== 'image')) {
      addMsg('app', 'Mode « image seulement » choisi, mais aucune image importée. Touchez <strong>+</strong> et choisissez une image, puis renvoyez votre instruction.');
      return;
    }
    var plan = E.planVideo(connectors, { prompt: intent.prompt, duration: intent.duration, priority: 'balanced' });
    try {
      localStorage.setItem('cu_last_plan', JSON.stringify(plan));
      var allPlans = JSON.parse(localStorage.getItem('cu_plans') || '[]');
      allPlans.push({ conversationId: activeId, at: new Date().toISOString(), plan: plan });
      localStorage.setItem('cu_plans', JSON.stringify(allPlans.slice(-50)));
    } catch (e) {}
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
    if (!text && !attachments.length) return;
    var html = esc(text);
    attachments.forEach(function(a){
      html += a.kind === 'video'
        ? '<video src="' + a.url + '" controls muted playsinline></video>'
        : (a.kind === 'image' ? '<img src="' + a.url + '" alt="Image importée">' : '<br>📄 ' + esc(a.file.name));
    });
    addMsg('user', html || '(fichier importé)');
    var cur = conversations.filter(function(c){ return c.id === activeId; })[0];
    if (cur && text && /^Conversation \d+$/.test(cur.title)) {
      cur.title = text.replace(/\s+/g, ' ').slice(0, 42);
      saveConversations();
    }
    $('chatInput').value = '';
    try {
      var drafts2 = JSON.parse(localStorage.getItem('cu_drafts') || '{}');
      delete drafts2[activeId];
      localStorage.setItem('cu_drafts', JSON.stringify(drafts2));
    } catch(e) {}
    var calc = tryCalc(text);
    if (calc !== null) { addMsg('app', esc(text) + ' = <strong>' + esc(calc) + '</strong>'); attachments = []; renderAttachments(); return; }
    var intent = E.parseIntent(text, connectors);
    var joined = attachments.slice();
    if (joined.length) {
      attachments = []; renderAttachments();
      joined.forEach(function(a){
        var rd = new FileReader();
        rd.onload = function(){
          var b64 = String(rd.result).split(',')[1] || '';
          sendToProvider(text || 'Analyse ce fichier et explique-le simplement en français.', chatContext(text),
            { mime: a.file.type || 'application/octet-stream', data: b64, name: a.file.name });
        };
        rd.readAsDataURL(a.file);
      });
    }
    else if (/^(génère|genere|crée|cree|dessine|fais)( |-)?(moi )?(une |un )?(image|photo|dessin|affiche)/i.test(text)) {
      sendToProvider(text, chatContext(text), null, true);
    }
    else if (intent.type === 'connect') authCard(intent);
    else if (intent.type === 'video') {
      videoPlan(intent.type === 'video' ? intent : { prompt: text, duration: 45 });
      sendToProvider('Crée le scénario complet de cette vidéo, scène par scène, avec les dialogues en français : ' + text, chatContext(text));
    }
    else {
      var waiting = addMsg('app', '…', false);
      fetch('https://connecteur-cerveau.timonmuhindo1.workers.dev/api/chat/status').then(function(r){ return r.json(); }).then(function(st){
        waiting.remove();
        if (st.state !== 'configured_untested') { localReply(text); return; }
        sendToProvider(text, chatContext(text));
      }).catch(function(){
        waiting.remove();
        localReply(text);
      });
    }
  }
  function localReply(text) {
    var t = text.toLowerCase();
    var reply;
    if (/^(bonjour|salut|bonsoir)/.test(t)) {
      reply = 'Bonjour Timon. Je suis votre Gemina IA. Écrivez-moi une vidéo à préparer, ou dites par exemple : « Connecte PixVerse ».';
    } else if (t.indexOf('merci') !== -1) {
      reply = 'Avec plaisir, Timon. On continue quand vous voulez.';
    } else if (t.indexOf('qui es') !== -1 || t.indexOf('tu es qui') !== -1) {
      reply = 'Je suis votre application Gemina IA : je prépare vos vidéos en combinant vos outils connectés, sans dépenser de crédits sans vos instructions.';
    } else {
      reply = 'J’ai bien reçu : « ' + esc(text.slice(0, 160)) + ' ».<br>' +
        'Mon cerveau IA en ligne n’est pas encore configuré, donc je réponds en local, honnêtement. ' +
        'Je peux déjà : préparer une vidéo (décrivez-la), combiner vos outils connectés (menu ⋯ → Connecteurs), ' +
        'ou connecter une application si vous écrivez « Connecte » suivi de son nom.';
    }
    addMsg('app', reply);
  }
  function chatContext(current) {
    var total = 0, out = [];
    history.slice(-10).forEach(function(m){
      var t = m.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (t === current) return;
      if (t && total + t.length <= 8000) { out.push({ who: m.who, text: t }); total += t.length; }
    });
    return out;
  }
  function askSendConfirmation(text) {
      var ctx = chatContext(text);
      var confirmDiv = addMsg('app', '<strong>Confirmation avant envoi</strong><br>' +
        (ctx.length ? 'Messages de contexte qui seront envoyés :<br>' +
          ctx.map(function(m){ return '• ' + esc(m.text); }).join('<br>') + '<br>' : '') +
        'Ce message quittera l’appareil vers le fournisseur IA configuré et peut entraîner des frais selon son tarif. ' +
        'Aucun fichier joint ne sera envoyé.' +
        '<div class="authcard"><button type="button" data-chat-send="1">Oui, envoyer au fournisseur IA</button>' +
        '<button type="button" data-chat-cancel="1">Annuler, rester en local</button></div>', false);
      confirmDiv.addEventListener('click', function(ev){
        if (ev.target.closest('[data-chat-cancel]')) {
          confirmDiv.remove();
          addMsg('app', 'Envoi annulé. Aucun appel externe. Les plans locaux et les Connecteurs restent disponibles.');
          return;
        }
        if (!ev.target.closest('[data-chat-send]')) return;
        confirmDiv.remove();
        sendToProvider(text, ctx);
      });
  }
  function sendToProvider(text, ctx, file, wantImage) {
      var waiting = addMsg('app', '…', false);
      fetch('https://connecteur-cerveau.timonmuhindo1.workers.dev/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, context: ctx || [], file: file || null, image: !!wantImage }) })
        .then(function(r){ return r.json().then(function(d){ d._status = r.status; return d; }); })
        .then(function(d){
          waiting.remove();
          if (d.image) addMsg('app', '<img src="data:' + (d.imageMime || 'image/png') + ';base64,' + d.image + '" alt="Image générée">' + (d.reply ? '<br>' + md(d.reply) : ''));
          else if (d.reply) addMsg('app', md(d.reply));
          else if (d._status === 501) addMsg('app', 'Cerveau IA non configuré : ' + esc(d.error || 'aucune clé API côté serveur.') +
            ' Votre demande n’a pas été traitée par un fournisseur. Je peux déjà préparer une création vidéo ou combiner les outils connectés.');
          else addMsg('app', 'Le fournisseur IA a refusé ou répondu de façon invalide. Votre demande n’a pas été traitée, aucune nouvelle tentative automatique.');
        })
        .catch(function(){
          waiting.remove();
          addMsg('app', 'Serveur inaccessible : le cerveau IA n’a pas reçu votre demande. ' +
            'Les plans locaux et les Connecteurs restent disponibles.');
        });
  }
  $('chatInput').addEventListener('input', function(){
    try {
      var drafts = JSON.parse(localStorage.getItem('cu_drafts') || '{}');
      drafts[activeId] = this.value;
      localStorage.setItem('cu_drafts', JSON.stringify(drafts));
    } catch(e) {}
  });
  function restoreDraft(){
    try {
      var drafts = JSON.parse(localStorage.getItem('cu_drafts') || '{}');
      $('chatInput').value = drafts[activeId] || '';
    } catch(e) { $('chatInput').value = ''; }
  }
  // Reconnaissance vocale : parler au lieu d'écrire (français)
  if ($('micButton')) $('micButton').addEventListener('click', function(){
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { addMsg('app', 'La reconnaissance vocale n\'est pas disponible dans ce navigateur. Essayez avec Chrome sur votre téléphone.'); return; }
    var rec = new SR(); rec.lang = 'fr-FR'; rec.interimResults = false;
    $('micButton').textContent = '●';
    rec.onresult = function(ev){
      var txt = ev.results[0][0].transcript;
      $('chatInput').value = txt; $('micButton').textContent = '🎤'; sendChat();
    };
    rec.onerror = function(){ $('micButton').textContent = '🎤'; addMsg('app', 'Je n\'ai pas entendu. Touchez le micro et parlez près du téléphone.'); };
    rec.onend = function(){ $('micButton').textContent = '🎤'; };
    rec.start();
  });
  // Interopérabilité Gemina IA : plugins, API externe, synthèse vocale, diagnostic
  window.GeminaIA = {
    version: '0.3.64',
    plugins: [],
    registerPlugin: function(p){ if (p && p.name && typeof p.run === 'function') { this.plugins.push(p); return true; } return false; },
    ask: function(text){ $('chatInput').value = text; sendChat(); },
    speak: function(text){
      if (!('speechSynthesis' in window)) return false;
      var u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR';
      speechSynthesis.cancel(); speechSynthesis.speak(u); return true;
    },
    diagnostic: function(){
      var checks = {
        chat: !!$('chatInput'), micro: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
        voix: 'speechSynthesis' in window, google: !!$('googleConnect'),
        historique: !!localStorage.getItem('cu_conversations'), plugins: this.plugins.length,
        enLigne: navigator.onLine
      };
      return checks;
    }
  };
  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(function(){}); }
  var _origAddMsg = addMsg;
  addMsg = function(who, html, save){
    var div = _origAddMsg(who, html, save);
    if (who === 'app' && html && html.length > 2 && html !== '…') {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.textContent = '🔊 Écouter'; btn.className = 'chip';
      btn.addEventListener('click', function(){ window.GeminaIA.speak(div.innerText.replace('🔊 Écouter','')); });
      div.appendChild(btn);
      var dbtn = document.createElement('button');
      dbtn.type = 'button'; dbtn.textContent = '⬇ Document'; dbtn.className = 'chip';
      dbtn.addEventListener('click', function(){
        window.GeminaIA.downloadDoc('gemina-ia-document.txt', div.innerText.replace('🔊 Écouter','').replace('⬇ Document','').trim());
      });
      div.appendChild(dbtn);
    }
    return div;
  };
  // Documents téléchargeables réels + mémoire personnalisée locale
  window.GeminaIA.downloadDoc = function(name, text){
    var blob = new Blob([text], {type:'text/plain;charset=utf-8'});
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  };
  window.GeminaIA.remember = function(fact){
    var m = []; try { m = JSON.parse(localStorage.getItem('gemina_memory') || '[]'); } catch(e) {}
    m.push(fact); localStorage.setItem('gemina_memory', JSON.stringify(m.slice(-50))); return m.length;
  };
  window.GeminaIA.memory = function(){
    try { return JSON.parse(localStorage.getItem('gemina_memory') || '[]'); } catch(e) { return []; }
  };
  $('sendButton').addEventListener('click', sendChat);
  $('chatInput').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); sendChat(); }
  });



  function checkPixverseApi(){
    var el = $('pixverseApiStatus'); if (!el || !window.fetch) return;
    fetch('api/connectors/pixverse/balance').then(function(r){ return r.json().then(function(d){ d._status = r.status; return d; }); })
      .then(function(d){
        el.textContent = d.api_connected ? 'connectée et vérifiée' : 'non connectée';
      }).catch(function(){ el.textContent = 'non connectée'; });
  }

  // Connexion aux services Google (Google Identity Services)
  var GOOGLE_CLIENT_ID = window.GEMINA_GOOGLE_CLIENT_ID || '';
  function googleUser(){ try { return JSON.parse(localStorage.getItem('gemina_google_user') || 'null'); } catch(e){ return null; } }
  function renderGoogleButton(){
    var b = $('googleConnect'); if (!b) return;
    var u = googleUser();
    b.textContent = u ? ('Google connecté : ' + (u.email || u.name || '') + ' (toucher pour déconnecter)') : 'Se connecter avec Google';
  }
  renderGoogleButton();
  if ($('googleConnect')) $('googleConnect').addEventListener('click', function(){
    $('menu').hidden = true;
    if (googleUser()) {
      localStorage.removeItem('gemina_google_user'); renderGoogleButton();
      addMsg('app', 'Compte Google déconnecté de Gemina IA sur cet appareil.');
      return;
    }
    if (!GOOGLE_CLIENT_ID) {
      addMsg('app', 'La connexion Google est prête dans l\'application. Il reste une seule chose : l\'identifiant Google de Gemina IA, créé gratuitement dans Google Cloud Console par Timon. Sans cet identifiant, Google refuse la connexion. Aucun mot de passe ne sera jamais demandé ici.');
      return;
    }
    if (!(window.google && google.accounts && google.accounts.id)) {
      addMsg('app', 'Google n\'est pas encore chargé. Vérifiez la connexion Internet, puis réessayez.');
      return;
    }
    google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: function(resp){
      try {
        var payload = JSON.parse(atob(resp.credential.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
        localStorage.setItem('gemina_google_user', JSON.stringify({ name: payload.name, email: payload.email, picture: payload.picture }));
        renderGoogleButton();
        addMsg('app', 'Bonjour ' + esc(payload.name || '') + ', votre compte Google ' + esc(payload.email || '') + ' est connecté à Gemina IA.');
      } catch(e) { addMsg('app', 'Connexion Google reçue, mais lecture du compte impossible.'); }
    }});
    google.accounts.id.prompt();
  });

  // Menu 3 points en haut à droite -> panneau Connecteurs
  $('menuButton').addEventListener('click', function(){
    var m = $('menu'); m.hidden = !m.hidden;
    $('menuButton').setAttribute('aria-expanded', String(!m.hidden));
  });
  $('openConnectors').addEventListener('click', function(){
    $('menu').hidden = true; $('chatView').hidden = true; $('connectorsView').hidden = false; render(); checkPixverseApi();
  });
  $('newConversation').addEventListener('click', function(){
    saveConversations();
    var c = { id: 'c' + Date.now(), title: 'Conversation ' + (conversations.length + 1), history: [] };
    conversations.push(c); activeId = c.id; history = c.history;
    $('menu').hidden = true; chatBox.innerHTML = ''; saveConversations(); restoreDraft();
    addMsg('app', 'Nouvelle conversation. Écrivez votre demande ici, ou touchez <strong>+</strong> pour importer une image ou une vidéo.', false);
  });
  $('conversationList').addEventListener('click', function(ev){
    var ren = ev.target.closest('[data-rename]');
    if (ren) {
      var rc = conversations.filter(function(c){ return c.id === ren.getAttribute('data-rename'); })[0];
      var name = window.prompt('Nouveau nom de la conversation', rc ? rc.title : '');
      if (rc && name && name.trim()) { rc.title = name.trim().slice(0, 60); saveConversations(); }
      return;
    }
    var tag = ev.target.closest('[data-tag]');
    if (tag) {
      var tc = conversations.filter(function(c){ return c.id === tag.getAttribute('data-tag'); })[0];
      var val = window.prompt('Étiquettes séparées par des virgules', tc && tc.tags ? tc.tags.join(', ') : '');
      if (tc && val !== null) {
        tc.tags = val.split(',').map(function(t){ return t.trim().slice(0, 24); }).filter(Boolean).slice(0, 5);
        saveConversations();
      }
      return;
    }
    var pin = ev.target.closest('[data-pin]');
    if (pin) {
      var pc = conversations.filter(function(c){ return c.id === pin.getAttribute('data-pin'); })[0];
      if (pc) { pc.pinned = !pc.pinned; saveConversations(); }
      return;
    }
    var arc = ev.target.closest('[data-archive]');
    if (arc) {
      var ac = conversations.filter(function(c){ return c.id === arc.getAttribute('data-archive'); })[0];
      if (ac) { ac.archived = !ac.archived; saveConversations(); }
      return;
    }
    var del = ev.target.closest('[data-delete]');
    if (del) {
      var did = del.getAttribute('data-delete');
      if (!window.confirm('Supprimer cette conversation sur cet appareil ?')) return;
      conversations = conversations.filter(function(c){ return c.id !== did; });
      if (!conversations.length) conversations = [{ id: 'c' + Date.now(), title: 'Conversation 1', history: [] }];
      if (activeId === did) {
        activeId = conversations[0].id; history = conversations[0].history || [];
        chatBox.innerHTML = '';
        history.forEach(function(m){ addMsg(m.who, m.html, false); });
      }
      saveConversations(); return;
    }
    var b = ev.target.closest('[data-conv]'); if (!b) return;
    saveConversations();
    activeId = b.getAttribute('data-conv');
    var cur = conversations.filter(function(c){ return c.id === activeId; })[0];
    history = cur ? (cur.history || []) : [];
    $('menu').hidden = true; chatBox.innerHTML = '';
    history.forEach(function(m){ addMsg(m.who, m.html, false); });
    saveConversations();
  });
  $('searchConversations').addEventListener('input', function(){
    var q = this.value.trim().toLowerCase(), box = $('searchResults');
    if (!q) { box.innerHTML = ''; return; }
    var out = [];
    conversations.forEach(function(c){
      (c.history || []).forEach(function(m){
        var txt = String(m.html).replace(/<[^>]+>/g, ' ');
        if (c.title.toLowerCase().indexOf(q) !== -1 || txt.toLowerCase().indexOf(q) !== -1) {
          out.push('<button type="button" data-conv="' + esc(c.id) + '">' +
            esc(c.title) + ' — ' + esc(txt.trim().slice(0, 80)) + '</button>');
        }
      });
    });
    box.innerHTML = out.slice(0, 20).join('') || '<p class="meta">Aucun résultat sur cet appareil.</p>';
  });
  $('searchResults').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-conv]'); if (!b) return;
    saveConversations();
    activeId = b.getAttribute('data-conv');
    var cur = conversations.filter(function(c){ return c.id === activeId; })[0];
    history = cur ? (cur.history || []) : [];
    $('menu').hidden = true; chatBox.innerHTML = '';
    history.forEach(function(m){ addMsg(m.who, m.html, false); });
    saveConversations();
  });
  $('diagnostic').addEventListener('click', function(){
    $('menu').hidden = true;
    fetch('https://connecteur-cerveau.timonmuhindo1.workers.dev/api/chat/status').then(function(r){ return r.json(); }).then(function(st){
      addMsg('app', '<strong>Diagnostic local</strong><br>Serveur local : répond.<br>Cerveau IA : ' +
        esc(st.state || st.status || 'état inconnu') +
        '<br>Génération vidéo depuis l’application : non disponible (aucune API fournisseur configurée).');
    }).catch(function(){
      addMsg('app', '<strong>Diagnostic local</strong><br>Serveur local : ne répond pas ici (page ouverte sans backend).<br>Chat et données locales restent utilisables.<br>Génération vidéo : non disponible.');
    });
  });
  $('briefTemplate').addEventListener('click', function(){
    $('menu').hidden = true;
    var tpl = 'Crée une vidéo 3D réaliste, verticale 9:16, environ {durée} secondes.\nSujet : {sujet}\nPersonnages : {personnages}\nStyle : {style}\nVoix : française, sous-titres français.\nFin : {fin}\nNe génère rien sans mon autorisation.';
    var box = $('input');
    box.value = (box.value ? box.value + '\n' : '') + tpl;
    box.focus();
  });
  $('showFavorites').addEventListener('click', function(){
    var favs = [];
    try { favs = JSON.parse(localStorage.getItem('cu_favorites') || '[]'); } catch(e) {}
    $('menu').hidden = true;
    if (!favs.length) { addMsg('app', 'Aucun message favori sur cet appareil.'); return; }
    addMsg('app', '<strong>Messages favoris (' + favs.length + ')</strong><br>' +
      favs.map(function(f){ return '• ' + esc(f.text.slice(0, 120)); }).join('<br>'));
  });
  $('privacySheet').addEventListener('click', function(){
    $('menu').hidden = true;
    addMsg('app', '<strong>Confidentialité et données</strong><br>' +
      '• Conservé sur cet appareil : conversations, brouillons, plans, favoris, étiquettes.<br>' +
      '• Médias joints : éphémères, jamais conservés ni envoyés au fournisseur.<br>' +
      '• Archives exportées : fichiers que vous gardez vous-même.<br>' +
      '• Texte au fournisseur IA : seulement si le cerveau est activé côté serveur et après votre confirmation, avec aperçu exact.<br>' +
      '• Activer un fournisseur peut entraîner des frais selon ses conditions.');
  });
  $('exportPlan').addEventListener('click', function(){
    $('menu').hidden = true;
    var plans = [];
    try { plans = JSON.parse(localStorage.getItem('cu_plans') || '[]'); } catch(e) {}
    var mine = plans.filter(function(p){ return p.conversationId === activeId; });
    if (!mine.length) { addMsg('app', 'Aucun plan à exporter pour cette conversation.'); return; }
    var last = mine[mine.length - 1];
    var md = '# Plan vidéo\n\nDate : ' + last.at + '\nDurée : ' + last.plan.durationSeconds +
      ' s\nScènes : ' + last.plan.scenes + '\nÉtat : ' +
      (last.plan.readyToGenerate ? 'outils prêts' : 'outils manquants') +
      '\n\nLimite : plan de préparation seulement, aucune génération, aucun crédit, faisabilité non garantie.\n';
    var blob = new Blob([md], { type: 'text/markdown' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'plan-video.md'; a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
  });
  $('revisePlan').addEventListener('click', function(){
    $('menu').hidden = true;
    var box = $('input');
    box.value = (box.value ? box.value + '\n' : '') +
      'Réviser mon plan : nouvelle durée {secondes}, priorité {qualité/vitesse/coût}. Recalcule localement, garde l’ancienne version, ne génère rien.';
    box.focus();
  });
  $('showPlans').addEventListener('click', function(){
    var allPlans = [];
    try { allPlans = JSON.parse(localStorage.getItem('cu_plans') || '[]'); } catch(e) {}
    var mine = allPlans.filter(function(p){ return p.conversationId === activeId; });
    $('menu').hidden = true;
    if (!mine.length) { addMsg('app', 'Aucun plan pour cette conversation. Les plans ne génèrent rien : ils préparent seulement la combinaison des outils.'); return; }
    addMsg('app', '<strong>Plans de cette conversation (' + mine.length + ')</strong><br>' +
      mine.map(function(p){ return '• ' + esc(p.at.slice(0, 10)) + ' — ' +
        esc(p.plan.durationSeconds) + ' s, ' + esc(p.plan.scenes) + ' scènes, ' +
        (p.plan.readyToGenerate ? 'outils prêts' : 'outils manquants'); }).join('<br>') +
      '<br>Plans consultables seulement : rien n’est généré, aucun crédit dépensé.');
  });
  $('importConversation').addEventListener('click', function(){ $('importInput').click(); });
  $('importInput').addEventListener('change', function(){
    var file = this.files && this.files[0]; this.value = '';
    if (!file) return;
    file.text().then(function(txt){
      if (txt.trim().charAt(0) === '{') {
        var data;
        try { data = JSON.parse(txt); } catch(e) { addMsg('app', 'Archive invalide : rien importé.'); return; }
        if (!data || data.version !== 1 || !Array.isArray(data.conversations) || !data.conversations.length) {
          addMsg('app', 'Archive non reconnue : rien importé.'); return;
        }
        if (!window.confirm('Importer cet arbre (' + data.conversations.length + ' conversations) sans écraser les fils existants ?')) return;
        saveConversations();
        var map = {}, stamp = Date.now();
        data.conversations.forEach(function(c, i){ map[c.id] = 'c' + stamp + '_' + i; });
        data.conversations.forEach(function(c){
          conversations.push({ id: map[c.id], title: String(c.title || 'Conversation').slice(0, 60),
            history: Array.isArray(c.history) ? c.history.slice(-60) : [],
            parentId: c.parentId && map[c.parentId] ? map[c.parentId] : undefined });
        });
        try {
          var plans = JSON.parse(localStorage.getItem('cu_plans') || '[]');
          (data.plans || []).forEach(function(p){
            if (map[p.conversationId]) plans.push({ conversationId: map[p.conversationId], at: p.at, plan: p.plan });
          });
          localStorage.setItem('cu_plans', JSON.stringify(plans.slice(-50)));
        } catch(e) {}
        saveConversations();
        addMsg('app', 'Arbre importé : ' + data.conversations.length + ' conversations ajoutées, fils existants préservés.');
        return;
      }
      var titleMatch = txt.match(/^# (.+)$/m);
      var title = titleMatch ? titleMatch[1].trim().slice(0, 60) : 'Conversation importée';
      var parts = txt.split(/\n\*\*(Timon|Application)\*\*\n/);
      var msgs = [];
      for (var i = 1; i < parts.length; i += 2) {
        var body = (parts[i + 1] || '').trim();
        if (body) msgs.push({ who: parts[i] === 'Timon' ? 'user' : 'app', html: md(body) });
      }
      if (!msgs.length) { addMsg('app', 'Fichier non reconnu : aucune conversation importée.'); return; }
      if (!window.confirm('Importer « ' + title + ' » (' + msgs.length + ' messages) comme nouvelle conversation ?')) return;
      saveConversations();
      var c = { id: 'c' + Date.now(), title: title, history: msgs.slice(-60) };
      conversations.push(c); activeId = c.id; history = c.history;
      $('menu').hidden = true; chatBox.innerHTML = '';
      history.forEach(function(m){ addMsg(m.who, m.html, false); });
      saveConversations();
    });
  });
  $('exportTree').addEventListener('click', function(){
    var rootId = activeId;
    var cur = conversations.filter(function(c){ return c.id === activeId; })[0];
    if (cur && cur.parentId) rootId = cur.parentId;
    var tree = conversations.filter(function(c){ return c.id === rootId || c.parentId === rootId; });
    var plans = [];
    try { plans = JSON.parse(localStorage.getItem('cu_plans') || '[]'); } catch(e) {}
    var ids = tree.map(function(c){ return c.id; });
    var data = { version: 1, exportedAt: new Date().toISOString(), conversations: tree,
      plans: plans.filter(function(p){ return ids.indexOf(p.conversationId) !== -1; }) };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'arbre-conversations.json'; a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
    $('menu').hidden = true;
  });
  $('exportConversation').addEventListener('click', function(){
    var cur = conversations.filter(function(c){ return c.id === activeId; })[0];
    var lines = ['# ' + (cur ? cur.title : 'Conversation'), ''];
    history.forEach(function(m){
      var txt = String(m.html).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '');
      lines.push('**' + (m.who === 'user' ? 'Timon' : 'Application') + '**', '', txt, '');
    });
    var blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'conversation.md';
    a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
    $('menu').hidden = true;
  });
  $('clearHistory').addEventListener('click', function(){
    $('menu').hidden = true;
    if (!window.confirm('Effacer toutes les conversations sur cet appareil ? Les connecteurs et les plans sont conservés.')) return;
    conversations = [{ id: 'c' + Date.now(), title: 'Conversation 1', history: [] }];
    activeId = conversations[0].id;
    history = [];
    saveConversations();
    chatBox.innerHTML = '';
    addMsg('app', 'Toutes les conversations ont été effacées sur cet appareil. Les connecteurs et les plans sont conservés.', false);
  });
  $('backToChat').addEventListener('click', function(){
    $('connectorsView').hidden = true; $('chatView').hidden = false;
  });
  $('catalogue').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-connect]');
    if (b) window.open(b.getAttribute('data-connect'), '_blank');
  });
  $('combineButton').addEventListener('click', function(){
    var plan = E.planVideo(connectors, { prompt: 'combinaison des outils connectés', duration: 40, priority: 'balanced' });
    $('combineResult').innerHTML = '<div class="result"><h3>Combinaison préparée — rien n’a été généré</h3><ol>' +
      plan.steps.map(function(st){
        return '<li><strong>'+esc(st.label)+'</strong> : '+(st.tool ? esc(st.tool) : '<span class="excluded">aucun outil disponible</span>')+'</li>';
      }).join('') + '</ol><p class="meta">'+esc(plan.creditGuard)+'</p></div>';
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
