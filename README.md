# TradeWise Pro

**Advanced Swing Trading Analysis, Technical Indicators & Risk Management Platform**

> **Educational & Research Disclaimer:** TradeWise Pro is an analytical and educational platform designed for learning technical analysis, risk management, and simulated paper trading. It is **not** an automated trading system, does **not** execute real orders, and **never** guarantees profits or presents technical signals as certainties.

---

## Architecture

```text
React Frontend (Vite, Lightweight Charts, Recharts)
        |
        v  REST API (Axios)
Node.js + Express Main Backend (Auth, Search, Orchestration, Virtual Trading, Journal)
        |
        +---- MongoDB via Mongoose ODM (Users, Watchlists, Analyses, Virtual Trades, Journal, Learning Progress)
        +---- Authorised Market Data Provider (Phase 3+)
        +---- Java Spring Boot Calculation Microservice (Technical Indicators, Support/Resistance, Risk Math)
```

- **Strict separation of concerns:** Mathematical indicators and financial calculations live exclusively in the Java Spring Boot microservice (`java-engine/`). Node.js/Express (`backend/`) handles authentication, database persistence, market-data orchestration, and API routing without duplicating calculation engines.

---

## Project Structure

```text
tradewise-pro/
├── frontend/          # React 18 + Vite + React Router + TradingView Lightweight Charts + Recharts
├── backend/           # Node.js + Express + Mongoose ODM + JWT + Rate Limiting
├── java-engine/       # Java 21 + Spring Boot 3 + Bean Validation + JUnit 5 + Maven
├── docker-compose.yml # Full multi-service stack
├── .env.example       # Environment variable template
└── README.md
```

---

## Quick Start (Local Development)

### Prerequisites
- Node.js 20+ (tested on v24)
- JDK 21+ (Maven Wrapper included in `java-engine/`)
- MongoDB 7+ or 8+ (local service or Docker)

### 1. Configure Environment
Copy `.env.example` to `backend/.env` and `frontend/.env` (or export variables in your shell).

### 2. Start MongoDB
Start your local MongoDB instance (or run `docker compose up -d mongodb`).

### 3. Start the Java Calculation Service (Port 8081)
```powershell
cd java-engine
.\mvnw.cmd spring-boot:run
```

### 4. Start the Node.js + Express Backend (Port 5000)
```powershell
cd backend
npm install
npm run dev
```

### 5. Start the React Frontend (Port 5173)
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Development Phases

- [x] **Phase 1:** Monorepo architecture, React dashboard (20 sections, Dark/Light themes), Express backend, MongoDB Mongoose models, Java Spring Boot service foundation, health wiring, and baseline tests.
- [x] **Phase 2:** Full Java mathematical calculation engine (15+ services, internal REST APIs, Express proxy routes) & comprehensive JUnit 5 + Jest tests.
- [x] **Phase 3:** Stock search (NSE/BSE & global symbol resolution), authorised market-data provider adapters (Twelve Data & Alpha Vantage), TTL caching, freshness tagging, historical OHLCV endpoints, and Stock Search / Live Analysis UI.
- [x] **Phase 4:** Interactive TradingView Lightweight Charts Candlestick Chart (OHLC/wick anatomy HUD, date filters, volume histogram, EMA/SMA/S&R/Pivot overlays, manual price levels), EMA & SMA Analysis page (including custom EMA), and Volume Analysis page (with Volume Profile).
- [x] **Phase 5:** Support & Resistance page (editable zones, trendlines, EMA reactions, confirmation delay disclosure, traditional Pivot Points calculator) and Technical Indicators page (RSI, MACD, Bollinger Bands, ATR, Stochastic, Session VWAP, ADX).
- [x] **Phase 6:** All 6 interactive Java-backed Trade Planning & Risk Calculators (Entry Price, Stop-Loss, Target Price, Position Sizing, Risk/Reward, and Trading Cost + Opening Gap + Execution Slippage).
- [x] **Phase 7:** Company Fundamentals (`/api/company/:symbol/fundamentals` & Fundamentals dashboard with reporting period/source & missing-vs-zero fidelity) and Complete 18-Section Trade Analysis Report (`A`–`R` with strictly neutral educational summary labels).
- [x] **Phase 8:** Virtual paper-trading ledger (`/api/virtual-trades` + Java `ExpectancyService` performance stats + cumulative P&L curve) and Trading Journal (`/api/journal` + full snapshot logging, filters, and formula-safe CSV export).
- [x] **Phase 9:** Full JWT authentication (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`), bcrypt password hashing, auth rate limiting, Watchlist & Learning Progress persistence, authenticated CSV export, security hardening, and full-stack test verification.
