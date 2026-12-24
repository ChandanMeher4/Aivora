import importlib.util
import os
import sys
import unittest
from pathlib import Path

os.environ["XTTS_SKIP_LOAD"] = "true"
os.environ["XTTS_INTERNAL_TOKEN"] = "test-secret"

# Load app module by path so tests run cleanly without package install
APP_PATH = Path(__file__).resolve().parent.parent / "app.py"
spec = importlib.util.spec_from_file_location("xtts_app", APP_PATH)
xtts_app = importlib.util.module_from_spec(spec)
sys.modules["xtts_app"] = xtts_app
spec.loader.exec_module(xtts_app)


class XttsValidationTests(unittest.TestCase):
    def test_verify_token_accepts_exact_and_rejects_wrong(self):
        xtts_app._verify_token("test-secret")
        with self.assertRaises(Exception) as ctx:
            xtts_app._verify_token("wrong")
        self.assertEqual(getattr(ctx.exception, "status_code", None), 401)

    def test_health_payload_shape(self):
        data = xtts_app.health(x_internal_token="test-secret")
        self.assertEqual(data["model_loaded"], False)
        self.assertEqual(data["status"], "degraded")
        self.assertIn("device", data)


if __name__ == "__main__":
    unittest.main()
