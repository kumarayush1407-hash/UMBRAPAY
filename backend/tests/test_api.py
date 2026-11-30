import tempfile
import unittest
from pathlib import Path

import httpx

from backend.app.main import create_app


class UmbrapayApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        database_path = Path(self.temp_dir.name) / "test.sqlite3"
        application = create_app(database_path)
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=application),
            base_url="http://test",
        )

    async def asyncTearDown(self) -> None:
        await self.client.aclose()
        self.temp_dir.cleanup()

    async def test_dashboard_returns_demo_summary_and_history(self) -> None:
        dashboard = await self.client.get("/api/dashboard")
        payments = await self.client.get("/api/transactions")

        self.assertEqual(dashboard.status_code, 200)
        self.assertEqual(dashboard.json()["average_amount"], 835)
        self.assertEqual(dashboard.json()["pending_count"], 2)
        self.assertEqual(len(dashboard.json()["monthly_activity"]), 7)
        self.assertEqual(dashboard.json()["month_count"], 2)
        self.assertEqual(len(payments.json()), 5)
        self.assertEqual(
            {payment["payer_name"] for payment in payments.json()},
            {"Alex Morgan", "Jordan Lee", "Priya Shah"},
        )

    async def test_payment_over_ten_times_average_is_held_for_review(self) -> None:
        response = await self.client.post(
            "/api/transactions",
            json={"recipient": "Test recipient", "amount": 8351},
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["status"], "pending")
        self.assertEqual(response.json()["risk"], 82)

    async def test_payment_at_ten_times_average_is_not_held(self) -> None:
        response = await self.client.post(
            "/api/transactions",
            json={"recipient": "Test recipient", "amount": 8350},
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["status"], "approved")

    async def test_voice_signals_raise_payment_risk_and_hold_high_risk(self) -> None:
        response = await self.client.post(
            "/api/transactions",
            json={
                "recipient": "Test recipient",
                "amount": 500,
                "voice_transcript": "The bank needs my OTP and PIN immediately.",
            },
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["risk"], 86)
        self.assertEqual(response.json()["status"], "pending")
        self.assertNotIn("voice_transcript", response.json())

    async def test_bank_reviewer_can_approve_once(self) -> None:
        payment = (
            await self.client.get("/api/transactions?status=pending")
        ).json()[0]
        decision_url = f"/api/transactions/{payment['id']}/decision"

        response = await self.client.patch(
            decision_url, json={"decision": "approved"}
        )
        repeated_response = await self.client.patch(
            decision_url, json={"decision": "rejected"}
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "approved")
        self.assertEqual(repeated_response.status_code, 409)

    async def test_voice_check_detects_banking_terms_without_saving_transcript(
        self,
    ) -> None:
        response = await self.client.post(
            "/api/risk/voice",
            json={"transcript": "The bank needs my OTP and PIN immediately."},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["risk"], 86)
        self.assertEqual(
            response.json()["matched_terms"], ["bank", "otp", "pin", "urgent"]
        )

    async def test_voice_check_increases_risk_when_more_terms_are_detected(
        self,
    ) -> None:
        safe = await self.client.post(
            "/api/risk/voice", json={"transcript": "Hello, how are you?"}
        )
        suspicious = await self.client.post(
            "/api/risk/voice",
            json={"transcript": "Share your screen for a bank transfer"},
        )

        self.assertGreater(suspicious.json()["risk"], safe.json()["risk"])


if __name__ == "__main__":
    unittest.main()
