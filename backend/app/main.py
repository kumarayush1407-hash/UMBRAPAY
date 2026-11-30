from __future__ import annotations
import calendar
import os
import re
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Iterator, Literal
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT_DIR = Path(__file__).resolve().parents[1]
DEFAULT_DATABASE = ROOT_DIR / "data" / "umbrapay.sqlite3"
DATABASE_PATH = Path(os.environ.get("UMBRAPAY_DB_PATH", str(DEFAULT_DATABASE)))
STATUSES = ("pending", "approved", "rejected")
VOICE_TERMS = (
    ("bank", re.compile(r"\bbank(?:ing)?\b", re.IGNORECASE)),
    ("otp", re.compile(r"\b(?:otp|one[- ]time password|verification code)\b", re.IGNORECASE)),
    ("pin", re.compile(r"\bpin\b", re.IGNORECASE)),
    ("password", re.compile(r"\bpassword\b", re.IGNORECASE)),
    ("transfer", re.compile(r"\btransfer\b", re.IGNORECASE)),
    ("urgent", re.compile(r"\b(?:urgent|immediately|right now)\b", re.IGNORECASE)),
    ("remote access", re.compile(r"\b(?:remote access|share (?:your )?screen)\b", re.IGNORECASE)),
    ("account blocked", re.compile(r"\baccount (?:blocked|suspended|frozen)\b", re.IGNORECASE)),
)
class PaymentCreate(BaseModel):
    recipient: str = Field(min_length=1, max_length=45)
    amount: int = Field(gt=0, le=10_000_000_000)
    payer_name: str = Field(default="Alex Morgan", min_length=1, max_length=45)
    voice_transcript: str | None = Field(default=None, max_length=10_000)
class PaymentDecision(BaseModel):
    decision: Literal["approved", "rejected"]
class VoiceCheck(BaseModel):
    transcript: str = Field(max_length=10_000)


@contextmanager
def database_connection(path: Path) -> Iterator[sqlite3.Connection]:
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
    finally:
        connection.close()


def _serialize(row: sqlite3.Row) -> dict[str, object]:
    return {
        "id": row["id"],
        "payer_name": row["payer_name"],
        "recipient": row["recipient"],
        "amount": row["amount"],
        "created_at": row["created_at"],
        "status": row["status"],
        "risk": row["risk"],
        "reason": row["reason"],
        "source": row["source"],
    }


def initialize_database(path: Path, seed_demo: bool = True) -> None:
    with database_connection(path) as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS transactions (
                id TEXT PRIMARY KEY,
                payer_name TEXT NOT NULL DEFAULT 'Alex Morgan',
                recipient TEXT NOT NULL,
                amount INTEGER NOT NULL CHECK (amount > 0),
                created_at TEXT NOT NULL,
                status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
                risk INTEGER NOT NULL CHECK (risk BETWEEN 0 AND 100),
                reason TEXT NOT NULL,
                source TEXT NOT NULL
            )
            """
        )
        columns = {
            column["name"]
            for column in connection.execute("PRAGMA table_info(transactions)")
        }
        if "payer_name" not in columns:
            connection.execute(
                """
                ALTER TABLE transactions
                ADD COLUMN payer_name TEXT NOT NULL DEFAULT 'Alex Morgan'
                """
            )
            connection.executemany(
                "UPDATE transactions SET payer_name = ? WHERE id = ?",
                [
                    ("Jordan Lee", "demo-2"),
                    ("Jordan Lee", "demo-3"),
                    ("Priya Shah", "demo-5"),
                ],
            )
        count = connection.execute("SELECT COUNT(*) FROM transactions").fetchone()[0]
        if seed_demo and count == 0:
            now = datetime.now(timezone.utc)
            samples = [
                ("Alex Morgan", "Maya Patel", 1250, "approved", 8, "Usual payment pattern", "UPI · maya.patel@upi", 1),
                ("Jordan Lee", "Green Basket Market", 860, "approved", 5, "Usual payment pattern", "UPI · greenbasket@upi", 2),
                ("Jordan Lee", "Rohan Mehta", 2400, "pending", 74, "Unusually large amount", "UPI · rohan.m@upi", 3),
                ("Alex Morgan", "City Cab Co.", 420, "approved", 3, "Usual payment pattern", "UPI · citycab@upi", 4),
                ("Priya Shah", "Aarav Shah", 780, "pending", 61, "Voice safety check triggered", "UPI · aarav.s@upi", 5),
            ]
            for payer, name, amount, status, risk, reason, source, days_ago in samples:
                created_at = now.replace(microsecond=0)
                created_at -= timedelta(days=days_ago)
                connection.execute(
                    """
                    INSERT INTO transactions
                    (id, payer_name, recipient, amount, created_at, status, risk, reason, source)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        f"demo-{days_ago}",
                        payer,
                        name,
                        amount,
                        created_at.isoformat(),
                        status,
                        risk,
                        reason,
                        source,
                    ),
                )
        connection.commit()


def average_payment(connection: sqlite3.Connection, payer_name: str) -> float:
    row = connection.execute(
        """
        SELECT AVG(amount) AS average_amount
        FROM transactions
        WHERE payer_name = ? AND status IN ('approved', 'pending')
        """,
        (payer_name,),
    ).fetchone()
    return float(row["average_amount"] or 0)


def analyze_voice(transcript: str) -> dict[str, object]:
    matches = [label for label, pattern in VOICE_TERMS if pattern.search(transcript)]
    score = min(95, 18 + len(matches) * 17) if matches else 6
    return {"risk": score, "matched_terms": matches}


def create_app(database_path: Path = DATABASE_PATH, seed_demo: bool = True) -> FastAPI:
    initialize_database(database_path, seed_demo=seed_demo)
    application = FastAPI(
        title="UMBRAPAY API",
        version="1.0.0",
        description="Local demo API for payment history, risk checks, and bank review.",
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=["http://127.0.0.1:5173", "http://localhost:5173","https://umbrapay-six.vercel.app/"],
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["*"],
    )

    @application.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @application.get("/api/dashboard")
    def dashboard(
        user: str = Query(default="Alex Morgan", min_length=1, max_length=45),
    ) -> dict[str, object]:
        now = datetime.now(timezone.utc)
        with database_connection(database_path) as connection:
            rows = connection.execute(
                "SELECT * FROM transactions ORDER BY created_at DESC"
            ).fetchall()
            transactions = [_serialize(row) for row in rows]

        current_month = now.strftime("%Y-%m")
        user_transactions = [
            item
            for item in transactions
            if item["payer_name"] == user
        ]
        current_month_items = [
            item
            for item in user_transactions
            if str(item["created_at"]).startswith(current_month)
            and item["status"] != "rejected"
        ]
        monthly_activity = []
        month_year = now.year
        month_number = now.month
        for offset in range(6, -1, -1):
            year, month = month_year, month_number - offset
            while month <= 0:
                year -= 1
                month += 12
            key = f"{year:04d}-{month:02d}"
            total = sum(
                int(item["amount"])
                for item in user_transactions
                if str(item["created_at"]).startswith(key)
                and item["status"] != "rejected"
            )
            monthly_activity.append(
                {"month": calendar.month_abbr[month], "total": total}
            )

        paid_items = [
            item
            for item in user_transactions
            if item["status"] in ("approved", "pending")
        ]
        return {
            "month_total": sum(int(item["amount"]) for item in current_month_items),
            "month_count": len(current_month_items),
            "average_amount": (
                round(sum(int(item["amount"]) for item in paid_items) / len(paid_items))
                if paid_items
                else 0
            ),
            "pending_count": sum(item["status"] == "pending" for item in transactions),
            "monthly_activity": monthly_activity,
        }

    @application.get("/api/transactions")
    def list_transactions(
        status: str | None = Query(default=None),
        user: str | None = Query(default=None, min_length=1, max_length=45),
    ) -> list[dict[str, object]]:
        if status is not None and status not in STATUSES:
            raise HTTPException(status_code=422, detail="Invalid payment status.")
        conditions = []
        values: list[str] = []
        if status is not None:
            conditions.append("status = ?")
            values.append(status)
        if user is not None:
            conditions.append("payer_name = ?")
            values.append(user)
        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        with database_connection(database_path) as connection:
            rows = connection.execute(
                f"SELECT * FROM transactions {where_clause} ORDER BY created_at DESC",
                values,
            ).fetchall()
            return [_serialize(row) for row in rows]

    @application.post("/api/transactions", status_code=201)
    def create_transaction(payment: PaymentCreate) -> dict[str, object]:
        recipient = payment.recipient.strip()
        if not recipient:
            raise HTTPException(status_code=422, detail="Recipient is required.")

        with database_connection(database_path) as connection:
            payer_name = payment.payer_name.strip()
            if not payer_name:
                raise HTTPException(status_code=422, detail="Payer name is required.")
            average = average_payment(connection, payer_name)
            unusually_large = average > 0 and payment.amount > average * 10
            elevated = average > 0 and payment.amount > average * 5
            amount_risk = 82 if unusually_large else (53 if elevated else 8)
            voice_result = analyze_voice(payment.voice_transcript or "")
            voice_risk = int(voice_result["risk"]) if payment.voice_transcript else 0
            risk = max(amount_risk, voice_risk)
            status = "pending" if unusually_large or risk >= 60 else "approved"
            if unusually_large:
                reason = "More than 10× your average payment"
            elif voice_risk >= 60:
                reason = "Elevated voice-phishing indicators"
            elif voice_risk > amount_risk:
                reason = "Voice check increased the risk"
            elif elevated:
                reason = "Higher than your usual payment"
            else:
                reason = "Usual payment pattern"
            transaction_id = str(uuid.uuid4())
            created_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
            connection.execute(
                """
                INSERT INTO transactions
                (id, payer_name, recipient, amount, created_at, status, risk, reason, source)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    transaction_id,
                    payer_name,
                    recipient,
                    payment.amount,
                    created_at,
                    status,
                    risk,
                    reason,
                    "UMBRAPAY demo",
                ),
            )
            connection.commit()
            row = connection.execute(
                "SELECT * FROM transactions WHERE id = ?", (transaction_id,)
            ).fetchone()
            return _serialize(row)

    @application.patch("/api/transactions/{transaction_id}/decision")
    def decide_transaction(
        transaction_id: str, decision: PaymentDecision
    ) -> dict[str, object]:
        with database_connection(database_path) as connection:
            row = connection.execute(
                "SELECT * FROM transactions WHERE id = ?", (transaction_id,)
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Payment not found.")
            if row["status"] != "pending":
                raise HTTPException(
                    status_code=409, detail="This payment has already been reviewed."
                )
            connection.execute(
                "UPDATE transactions SET status = ? WHERE id = ?",
                (decision.decision, transaction_id),
            )
            connection.commit()
            updated = connection.execute(
                "SELECT * FROM transactions WHERE id = ?", (transaction_id,)
            ).fetchone()
            return _serialize(updated)

    @application.post("/api/risk/voice")
    def check_voice(check: VoiceCheck) -> dict[str, object]:
        return analyze_voice(check.transcript)

    return application


app = create_app()
