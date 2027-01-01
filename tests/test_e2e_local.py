import json, os, threading, unittest, urllib.request
from http.server import ThreadingHTTPServer
import sys
sys.path.insert(0, 'backend')
os.environ.pop('ORCHESTRATOR_API_KEY', None)
os.environ.pop('PIXVERSE_API_KEY', None)
import server

class TestE2ELocal(unittest.TestCase):
    def test_parcours_sans_cle(self):
        srv = ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        t = threading.Thread(target=srv.serve_forever, daemon=True); t.start()
        base = 'http://127.0.0.1:%d' % srv.server_address[1]
        try:
            with urllib.request.urlopen(base + '/api/chat/status') as r:
                st = json.load(r)
            self.assertIn('state', st)
            with urllib.request.urlopen(base + '/api/connectors') as r:
                self.assertTrue(json.load(r))
        finally:
            srv.shutdown()
if __name__ == '__main__':
    unittest.main()
