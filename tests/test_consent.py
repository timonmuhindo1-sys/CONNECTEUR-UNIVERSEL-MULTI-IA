import os, unittest
os.environ.pop('ORCHESTRATOR_ENABLED', None)
os.environ.pop('ORCHESTRATOR_API_KEY', None)
import sys
sys.path.insert(0, 'backend')
import server

class TestConsent(unittest.TestCase):
    def test_desactive_aucun_appel(self):
        reply, err = server.orchestrator_chat('bonjour', [])
        self.assertIsNone(reply)
        self.assertIn('Aucun appel fournisseur', err)
if __name__ == '__main__':
    unittest.main()
