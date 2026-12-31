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
