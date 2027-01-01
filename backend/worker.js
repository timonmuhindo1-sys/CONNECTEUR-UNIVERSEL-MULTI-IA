// Cerveau du Connecteur Universel — Cloudflare Worker (gratuit).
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
      return json(env.GEMINI_API_KEY
        ? { state: 'configured_untested', message: 'Cerveau Gemini configuré côté serveur.' }
        : { state: 'missing_key', message: 'Clé Gemini manquante côté serveur.' });
    }
    if (url.pathname.endsWith('/api/chat') && request.method === 'POST') {
      if (!env.GEMINI_API_KEY) return json({ error: 'Cerveau non configuré.' }, 501);
      const body = await request.json().catch(() => ({}));
      const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const contents = (body.context || []).slice(-10).map(m => ({
        role: m.who === 'app' ? 'model' : 'user',
        parts: [{ text: String(m.text || '').slice(0, 2000) }] }));
      contents.push({ role: 'user', parts: [{ text: String(body.message || '').slice(0, 8000) }] });
      const r = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
        { method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text:
              'Tu es le cerveau du Connecteur Universel de Timon. Réponds en français simple et direct. ' +
              'Tu réponds aux questions, tu rédiges des textes, tu génères du code, tu prépares des vidéos ' +
              'en combinant les outils connectés. Tu ne dépenses jamais de crédits sans les instructions de Timon. ' +
              'Si tu ne sais pas, dis-le honnêtement.' }] },
            contents }) });
      const data = await r.json().catch(() => ({}));
      const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
      if (!reply) return json({ error: 'Le cerveau Gemini n’a pas répondu.' }, 502);
      return json({ reply });
    }
    return json({ error: 'Route inconnue.' }, 404);
  }
};
