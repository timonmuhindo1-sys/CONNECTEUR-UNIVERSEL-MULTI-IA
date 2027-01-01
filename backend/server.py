#!/usr/bin/env python3
"""Backend local du Connecteur Universel Multi-IA (bibliothèque standard seulement).

Endpoints :
  GET  /api/connectors          catalogue + soldes vérifiés
  GET  /api/select?category=video_generation&priority=balanced
  POST /api/plan  {"prompt": "...", "duration": 45, "priority": "balanced"}
  GET  /api/plans               historique des plans préparés (SQLite)
  POST /api/chat  {"message": "..."}  cerveau orchestrateur (API compatible OpenAI)

Cerveau orchestrateur : définir côté serveur ORCHESTRATOR_API_KEY,
ORCHESTRATOR_API_URL (défaut https://api.openai.com/v1/chat/completions)
et ORCHESTRATOR_MODEL. Sans clé, /api/chat répond honnêtement 501.
Aucune API puissante gratuite et sans limite n'existe : les limites sont
celles du fournisseur choisi par Timon.

Aucun appel vers un fournisseur, aucune génération, aucune clé API ici.
Les clés futures iront dans des variables d'environnement côté serveur,
jamais dans le code ni dans le navigateur.
"""
import json
import math
import os
import sqlite3
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from urllib.request import Request, urlopen
from urllib.error import URLError

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "connectors.json"
DB_PATH = Path(os.environ.get("CU_DB_PATH", ROOT / "backend" / "plans.db"))


def load_connectors():
    return json.loads(DATA.read_text(encoding="utf-8"))["connectors"]


def exclusion_reason(c, category):
    if c.get("status") == "blocked":
        return "bloqué (vérification humaine)"
    if c.get("status") != "connected":
        return "non connecté"
    if category and category not in c.get("categories", []):
        return "ne fait pas cette tâche"
    if c.get("credits") is None:
        return "crédits non vérifiés"
    if c["credits"] <= 0:
        return "0 crédit"
    if c.get("min_credits") and c["credits"] < c["min_credits"]:
        return (f"solde insuffisant ({c['credits']} < {c['min_credits']} "
                "minimum pour une scène)")
    return None


def score(c, priority):
    q, s, cost = c.get("quality", 0), c.get("speed", 0), c.get("cost", 0)
    bonus = min(c.get("credits") or 0, 100) / 100
    if priority == "quality":
        return round(q * 3 + s + (10 - cost) * 0.5 + bonus, 1)
    if priority == "cost":
        return round((10 - cost) * 3 + q + bonus, 1)
    if priority == "speed":
        return round(s * 3 + q + bonus, 1)
    return round(q * 2 + s + (10 - cost) + bonus, 1)


def rank(connectors, category, priority="balanced"):
    eligible, excluded = [], []
    for c in connectors:
        reason = exclusion_reason(c, category)
        if reason:
            excluded.append({"name": c["name"], "reason": reason})
        else:
            eligible.append({"name": c["name"], "credits": c["credits"],
                             "score": score(c, priority)})
    eligible.sort(key=lambda e: -e["score"])
    return {"category": category, "priority": priority,
            "eligible": eligible, "excluded": excluded}


PIPELINE = [
    ("scenario", "Scénario", "text"),
    ("storyboard", "Storyboard / images des scènes", "image_generation"),
    ("scenes", "Génération des scènes", "video_generation"),
    ("voice", "Voix", "voice"),
    ("lipsync", "Synchronisation labiale", "lipsync"),
    ("music", "Musique autorisée", "music"),
    ("editing", "Montage, transitions et sous-titres", "video_editing"),
]


def plan_video(connectors, prompt, duration=45, priority="balanced"):
    duration = max(5, min(600, int(duration or 45)))
    scenes = math.ceil(duration / 5)
    steps, blocked = [], []
    for step_id, label, category in PIPELINE:
        r = rank(connectors, category, priority)
        tool = r["eligible"][0]["name"] if r["eligible"] else None
        if tool is None:
            blocked.append(label)
        steps.append({
            "id": step_id,
            "label": label + (f" ({scenes} scènes de 5 s)" if step_id == "scenes" else ""),
            "category": category,
            "tool": tool,
            "fallbacks": [e["name"] for e in r["eligible"][1:]],
        })
    steps.append({"id": "quality", "label": "Contrôle qualité final",
                  "category": None, "tool": None, "fallbacks": []})
    return {"prompt": (prompt or "").strip(), "durationSeconds": duration,
            "scenes": scenes, "steps": steps,
            "readyToGenerate": not blocked, "blockedSteps": blocked,
            "creditGuard": "Aucune génération et aucun crédit dépensé sans les instructions de Timon."}


def db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("CREATE TABLE IF NOT EXISTS plans "
                 "(id INTEGER PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP, plan TEXT)")
    return conn


def pixverse_balance():
    """Vérifie l'authentification API PixVerse sans générer ni dépenser.
    Clé côté serveur uniquement : PIXVERSE_API_KEY. Les crédits API PixVerse
    sont séparés des crédits web gratuits et se paient à part."""
    key = os.environ.get("PIXVERSE_API_KEY", "").strip()
    if not key:
        return None, ("API PixVerse non connectée : aucune clé API côté serveur. "
                      "Les crédits web gratuits ne passent pas dans l'API, "
                      "dont les crédits se paient à part.")
    req = Request("https://app-api.pixverse.ai/openapi/v2/account/balance",
                  headers={"API-KEY": key, "Ai-trace-id": str(uuid.uuid4())})
    try:
        with urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8")), None
    except (URLError, json.JSONDecodeError) as exc:
        return None, "Vérification PixVerse refusée ou sans réponse : " + str(exc)[:200]


def orchestrator_status():
    """État local seulement, aucun appel fournisseur, aucune clé révélée."""
    if os.environ.get("ORCHESTRATOR_ENABLED", "").strip() != "1":
        return {"state": "disabled",
                "message": "Cerveau IA désactivé : aucune autorisation explicite côté serveur."}
    if not os.environ.get("ORCHESTRATOR_API_KEY", "").strip():
        return {"state": "missing_key",
                "message": "Cerveau IA activé mais clé API manquante côté serveur."}
    return {"state": "configured_untested",
            "message": "Cerveau IA configuré mais non testé : la clé n'est pas vérifiée."}


def orchestrator_chat(message, context=None):
    """Appelle le cerveau IA configuré côté serveur. Retourne (texte, erreur)."""
    if os.environ.get("ORCHESTRATOR_ENABLED", "").strip() != "1":
        return None, ("Cerveau IA désactivé : aucune autorisation explicite "
                      "(ORCHESTRATOR_ENABLED=1 côté serveur). Aucun appel fournisseur.")
    key = os.environ.get("ORCHESTRATOR_API_KEY", "").strip()
    if not key:
        return None, ("Cerveau IA non configuré : ajoutez ORCHESTRATOR_API_KEY "
                      "côté serveur (jamais dans le code). En attendant, le "
                      "moteur local prépare les plans et les combinaisons.")
    url = os.environ.get("ORCHESTRATOR_API_URL",
                         "https://api.openai.com/v1/chat/completions")
    model = os.environ.get("ORCHESTRATOR_MODEL", "gpt-4o-mini")
    body = json.dumps({
        "model": model,
        "messages": [
            {"role": "system", "content":
             "Tu es le cerveau orchestrateur du Connecteur Universel Multi-IA de Timon. "
             "Tu réponds en français simple, tu génères du code quand on te le demande, "
             "et tu combines les outils connectés pour préparer des vidéos de bonne qualité. "
             "Tu ne dépenses jamais de crédits sans les instructions de Timon."},
        ] + [
            {"role": "assistant" if m.get("who") == "app" else "user",
             "content": str(m.get("text", ""))[:2000]}
            for m in (context or [])[-10:] if isinstance(m, dict)
            and len(str(m.get("text", ""))) <= 8000
        ] + [{"role": "user", "content": str(message)[:8000]}],
    }).encode("utf-8")
    req = Request(url, data=body, headers={
        "Content-Type": "application/json",
        "Authorization": "Bearer " + key,
    })
    try:
        with urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return data["choices"][0]["message"]["content"], None
    except (URLError, KeyError, IndexError, json.JSONDecodeError) as exc:
        return None, "Le fournisseur IA a refusé ou n'a pas répondu : " + str(exc)[:200]


class Handler(BaseHTTPRequestHandler):
    def _json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/api/connectors":
            self._json(json.loads(DATA.read_text(encoding="utf-8")))
        elif url.path == "/api/select":
            q = parse_qs(url.query)
            self._json(rank(load_connectors(),
                            q.get("category", ["video_generation"])[0],
                            q.get("priority", ["balanced"])[0]))
        elif url.path == "/api/chat/status":
            self._json(orchestrator_status())
        elif url.path == "/api/connectors/pixverse/balance":
            data, error = pixverse_balance()
            if error:
                self._json({"provider": "pixverse", "api_connected": False, "error": error}, 501)
            else:
                self._json({"provider": "pixverse", "api_connected": True, "balance": data})
        elif url.path == "/api/plans":
            rows = db().execute("SELECT id, created_at, plan FROM plans ORDER BY id DESC LIMIT 50").fetchall()
            self._json([{"id": r[0], "created_at": r[1], "plan": json.loads(r[2])} for r in rows])
        elif url.path in ("/", "/index.html"):
            body = (ROOT / "index.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self._json({"error": "introuvable"}, 404)

    def do_POST(self):
        path = urlparse(self.path).path
        if path == "/api/chat":
            length = int(self.headers.get("Content-Length") or 0)
            try:
                payload = json.loads(self.rfile.read(length) or b"{}")
            except json.JSONDecodeError:
                return self._json({"error": "JSON invalide"}, 400)
            text, error = orchestrator_chat(payload.get("message", ""), payload.get("context"))
            if error:
                return self._json({"error": error}, 501)
            return self._json({"reply": text})
        if path != "/api/plan":
            return self._json({"error": "introuvable"}, 404)
        length = int(self.headers.get("Content-Length") or 0)
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            return self._json({"error": "JSON invalide"}, 400)
        plan = plan_video(load_connectors(), payload.get("prompt", ""),
                          payload.get("duration", 45), payload.get("priority", "balanced"))
        conn = db()
        conn.execute("INSERT INTO plans (plan) VALUES (?)",
                     (json.dumps(plan, ensure_ascii=False),))
        conn.commit()
        self._json(plan)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8765"))
    print(f"Connecteur Universel Multi-IA : http://127.0.0.1:{port}")
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
