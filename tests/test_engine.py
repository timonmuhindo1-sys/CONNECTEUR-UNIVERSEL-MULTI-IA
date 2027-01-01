import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
import server  # noqa: E402


class SelectionTests(unittest.TestCase):
    def setUp(self):
        self.connectors = server.load_connectors()

    def test_video_generation_picks_only_tool_with_credits(self):
        r = server.rank(self.connectors, "video_generation")
        self.assertEqual([e["name"] for e in r["eligible"]], [])
        reasons = {e["name"]: e["reason"] for e in r["excluded"]}
        self.assertEqual(reasons["Hailuo AI"], "0 crédit")
        self.assertEqual(reasons["Pika"], "0 crédit")

    def test_blocked_tool_never_selected(self):
        r = server.rank(self.connectors, "image_generation")
        self.assertEqual(r["eligible"], [])
        reasons = {e["name"]: e["reason"] for e in r["excluded"]}
        self.assertIn("bloqué", reasons["Leonardo AI"])

    def test_editing_picks_capcut(self):
        r = server.rank(self.connectors, "video_editing")
        self.assertEqual(r["eligible"][0]["name"], "CapCut")
        self.assertEqual(r["eligible"][0]["credits"], 100)

    def test_plan_is_honest_about_missing_tools(self):
        plan = server.plan_video(self.connectors, "grenouille et loup", 45)
        self.assertEqual(plan["scenes"], 9)
        self.assertFalse(plan["readyToGenerate"])
        self.assertIn("Voix", plan["blockedSteps"])
        scenes = [s for s in plan["steps"] if s["id"] == "scenes"][0]
        self.assertEqual(scenes["tool"], None)
        editing = [s for s in plan["steps"] if s["id"] == "editing"][0]
        self.assertEqual(editing["tool"], "CapCut")

    def test_no_api_key_in_catalogue(self):
        raw = (Path(__file__).resolve().parent.parent / "data" / "connectors.json").read_text()
        for marker in ("api_key", "apikey", "sk-", "Bearer "):
            self.assertNotIn(marker, raw)


if __name__ == "__main__":
    unittest.main()


class PixverseGuardTests(unittest.TestCase):
    def test_no_key_no_network_honest_status(self):
        import os
        old = os.environ.pop("PIXVERSE_API_KEY", None)
        try:
            data, error = server.pixverse_balance()
        finally:
            if old is not None:
                os.environ["PIXVERSE_API_KEY"] = old
        self.assertIsNone(data)
        self.assertIn("non connectée", error)
        self.assertIn("paient à part", error)

    def test_orchestrator_no_key_honest(self):
        import os
        old = os.environ.pop("ORCHESTRATOR_API_KEY", None)
        try:
            text, error = server.orchestrator_chat("bonjour")
        finally:
            if old is not None:
                os.environ["ORCHESTRATOR_API_KEY"] = old
        self.assertIsNone(text)
        self.assertIn("non configuré", error)
