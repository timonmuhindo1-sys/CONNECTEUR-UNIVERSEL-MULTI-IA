"""Construit une archive v1 reproductible, sans données locales ni clés."""
import hashlib, os, zipfile
FILES = ['README.md','index.html','assets/app.css','assets/app.js','assets/engine.js',
         'backend/server.py','data/connectors.json','docs/ARCHITECTURE.md']
out = 'connecteur-universel-v1.zip'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in FILES:
        if os.path.exists(f):
            z.write(f, f)
print(out, hashlib.sha256(open(out,'rb').read()).hexdigest())
