// Cerveau du Gemina IA — Cloudflare Worker (gratuit).
// Clé côté serveur uniquement : secret GEMINI_API_KEY (jamais dans le code).
// Modèle par défaut : Gemini Flash-Lite (offre gratuite Google AI Studio).
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = { 'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const json = (o, s = 200) => new Response(JSON.stringify(o),
      { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (url.pathname.endsWith('/api/chat/status')) {
      return json((env.GEMINI_API_KEY || env.GEMINIAPLKEY)
        ? { state: 'configured_untested', message: 'Cerveau Gemini configuré côté serveur.' }
        : { state: 'missing_key', message: 'Clé Gemini manquante côté serveur.' });
    }
    if (url.pathname.endsWith('/api/chat') && request.method === 'POST') {
      if (!(env.GEMINI_API_KEY || env.GEMINIAPLKEY)) return json({ error: 'Cerveau non configuré.' }, 501);
      const body = await request.json().catch(() => ({}));
      const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const contents = (body.context || []).slice(-10).map(m => ({
        role: m.who === 'app' ? 'model' : 'user',
        parts: [{ text: String(m.text || '').slice(0, 2000) }] }));
      const parts = [{ text: String(body.message || '').slice(0, 8000) }];
      if (body.file && body.file.data) parts.push({ inlineData: { mimeType: body.file.mime || 'application/octet-stream', data: body.file.data } });
      contents.push({ role: 'user', parts });
      const msg = String(body.message || '');
      const needsNews = /actualit|nouvelles|news|aujourd'hui|du jour|en direct|météo|meteo|prix|résultat|score/i.test(msg);
      let newsText = '';
      if (needsNews) {
        try {
          const q = encodeURIComponent(msg.slice(0, 120));
          const nr = await fetch('https://news.google.com/rss/search?q=' + q + '&hl=fr&gl=CD&ceid=CD:fr');
          const xml = await nr.text();
          const items = [...xml.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<pubDate>([\s\S]*?)<\/pubDate>/g)]
            .slice(0, 8).map(m => '- ' + m[1].replace(/<[^>]+>/g, '') + ' (' + m[2] + ')');
          if (items.length) newsText = '\n\nActualités récentes trouvées en direct (Google Actualités) :\n' + items.join('\n');
        } catch (e) {}
      }
      if (newsText) contents[contents.length - 1].parts[0].text += newsText +
        '\nRéponds avec ces actualités, simplement, avec les dates. Ne dis pas que tu n\'as pas accès aux actualités.';
      const r = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
        { method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': (env.GEMINI_API_KEY || env.GEMINIAPLKEY) },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text:
              'Tu es Gemina IA, l\'application d\'intelligence artificielle de Timon. Réponds en français simple et direct. ' +
              'Tu réponds aux questions, tu rédiges des textes, tu génères du code, tu prépares des vidéos ' +
              'en combinant les outils connectés. Tu traduis automatiquement entre toutes les langues : si Timon demande une traduction, donne seulement la traduction demandée. ' +
              'Tu analyses les images et les documents PDF et Word joints et tu les expliques simplement. ' +
              'Tu comprends les demandes complexes en plusieurs étapes et tu retiens ce que Timon te dit de retenir. ' +
              'Tu crées et modifies des documents : textes, tableaux, présentations, en donnant le contenu complet prêt à copier. ' +
              'Tu es aussi assistant en développement informatique : tu écris du code complet et propre, tu corriges les erreurs, tu expliques les programmes pas à pas, dans tous les langages. Quand tu donnes du code, mets-le dans un bloc de code complet, prêt à copier. ' +
              'Tu ne dépenses jamais de crédits sans les instructions de Timon. ' +
              'Si tu ne sais pas, dis-le honnêtement.' }] },
            contents }) });
      const data = await r.json().catch(() => ({}));
      const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
      if (body.image) {
        const ir = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent',
          { method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': (env.GEMINI_API_KEY || env.GEMINIAPLKEY) },
            body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: String(body.message || '') }] }] }) });
        const idata = await ir.json().catch(() => ({}));
        const ipart = idata?.candidates?.[0]?.content?.parts?.find(p => p.inlineData && p.inlineData.data);
        if (ipart) return json({ reply: reply || 'Voici votre image.', image: ipart.inlineData.data, imageMime: ipart.inlineData.mimeType || 'image/png' });
        return json({ reply: (reply || '') + '\n\nLimite honnête : la génération d\'image a été refusée par le service gratuit pour le moment. Réessayez plus tard.' });
      }
      if (!reply) return json({ error: 'Le cerveau Gemini n’a pas répondu.' }, 502);
      return json({ reply });
    }
    return json({ error: 'Route inconnue.' }, 404);
  }
};
