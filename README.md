# QuantEdge AI Paper Trading Terminal

A paper-trading system for Indian markets (NSE) with a React + Vite frontend and a FastAPI backend. All trading is simulated — no real capital is at risk.

## What it does

- **Paper trading**: Buy/sell signals from deterministic strategies (EMA crossover, Bollinger RSI mean reversion, ATR breakout, trend following) run through a risk manager and execute simulated orders.
- **Stock selection**: LangGraph selection graph runs twice daily (08:30 & 13:00 IST) to pick instruments; CrewAI research agents use a deterministic fallback (CrewAI not installed).
- **Market data**: Live prices and history via yfinance, market session 09:15–15:30 IST (Mon–Fri, NSE holidays excluded).
- **Dashboard**: Portfolio summary, holdings, P&L, algorithm status, watchlist with live prices, trade history, backend logs.

## Repository layout

```
Backend/   FastAPI + Python (API server + trading worker)
Frontend/  React 18 + Vite + TypeScript
```

## Commands

Backend (from `Backend/`):

```bash
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000   # API server
python worker.py                                     # trading loop (every 2 min during market hours)
```

Frontend (from `Frontend/`):

```bash
npm install
npm run dev
npm run lint   # tsc --noEmit
npm run build  # tsc --noEmit && vite build
```

## Configuration

Backend config lives in `Backend/.env` and `Backend/app/core/config.py`:

- `INITIAL_CAPITAL=2000.0` (INR) — starting paper capital
- `MARKET_TIMEZONE=Asia/Kolkata`
- `TRADING_INTERVAL_MINUTES=2` — trading cycle frequency during market hours
- `DATABASE_URL` — Neon PostgreSQL by default; uncomment the SQLite line for local dev

## Key behaviors

- Zero trades is normal when no strategy conditions trigger (EMA crossover, RSI oversold, ATR breakout, trend filter).
- LLMs never calculate indicators or place orders — all indicators and execution are deterministic Python.
- Existing DB portfolios keep their original capital; delete/recreate the portfolio to pick up a new `INITIAL_CAPITAL`.
- The frontend mock adapter is gated behind `VITE_USE_MOCK_DATA=true` in dev only and never reachable in production.
