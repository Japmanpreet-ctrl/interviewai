"""Small API tests for service authentication and input constraints."""

import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app


class ServiceApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_health_endpoint_is_available(self) -> None:
        self.assertEqual(self.client.get("/healthz").json(), {"status": "ok"})

    def test_chat_requires_internal_service_token(self) -> None:
        with patch.dict(os.environ, {"AI_SERVICE_TOKEN": "expected"}):
            response = self.client.post(
                "/v1/chat/completions",
                json={"messages": [{"role": "user", "content": "hello"}]},
            )
        self.assertEqual(response.status_code, 401)

    def test_chat_rejects_empty_messages(self) -> None:
        with patch.dict(os.environ, {"AI_SERVICE_TOKEN": "expected"}):
            response = self.client.post(
                "/v1/chat/completions",
                headers={"Authorization": "Bearer expected"},
                json={"messages": []},
            )
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
