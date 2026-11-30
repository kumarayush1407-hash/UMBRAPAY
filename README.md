# UMBRAPAY

UMBRAPAY is a local payment-safety demo with a React dashboard and a Python
FastAPI backend. It records sample payments for multiple account holders in
SQLite, flags payments over 10× that payer’s average for review, and provides a
bank-review queue across demo users.

## Stack

- React 19 and Vite for the frontend
- FastAPI and Pydantic for the API
- SQLite for local payment history
- Lucide React for icons
- Python `unittest` and HTTPX for API tests

## Run locally

Requirements: Node.js 18+ and Python 3.10+.

From the project directory, in PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
npm install
npm run dev
```

Open <http://127.0.0.1:5174>. Vite proxies `/api` requests to FastAPI on
<http://127.0.0.1:8010>. Interactive API documentation is available at
<http://127.0.0.1:8010/docs>.

The backend creates `backend/data/umbrapay.sqlite3` and inserts sample payments
when the database is empty. Set `UMBRAPAY_DB_PATH` to use a different SQLite
file. The local database is ignored by Git.

The customer view uses the sample Alex Morgan account. The bank-review view
shows all pending demo payments, including their payer names. This is shared
demo data, not separate authenticated user accounts.

## Checks

```powershell
npm run build
npm run test:backend
```

## Demo limitations

This project does not connect to a bank or payment provider and does not send
real money. The API has no user authentication or authorization, so run it only
as a local prototype; bank-review decisions are demo actions, not real bank
approvals. Risk values are simple heuristics, not fraud determinations. Voice
transcripts are sent to the local API for screening but are not stored. Browser
speech recognition may use a service provided by the browser vendor.
