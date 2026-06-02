# 🏦 Bankroll — Banking Management System

A full-stack banking management system built with **HTML/CSS/JS** (frontend) and **Node.js + Express + PostgreSQL** (backend).

---

## 📁 Project Structure

```
Bankroll/
├── frontend/
│   ├── index.html          ← Main app (all pages in one file)
│   ├── css/
│   │   └── style.css       ← All styles (mobile-first, responsive)
│   └── js/
│       └── app.js          ← All JS logic + API calls
│
└── backend/
    ├── server.js           ← Express entry point
    ├── package.json
    ├── .env.example        ← Copy to .env and fill in values
    ├── config/
    │   ├── db.js           ← PostgreSQL pool connection
    │   └── schema.sql      ← Run this in pgAdmin to create tables
    ├── middleware/
    │   └── auth.js         ← JWT verification middleware
    └── routes/
        ├── auth.js         ← POST /api/auth/register|login
        ├── customers.js    ← CRUD /api/customers
        ├── accounts.js     ← CRUD /api/accounts
        ├── transactions.js ← /api/transactions + /transfer
        └── loans.js        ← /api/loans
```

---

## 🛠 Setup Guide

### Step 1 — PostgreSQL / pgAdmin
1. Open **pgAdmin 4**
2. Right-click **Databases** → **Create** → **Database**
3. Name it: `Bankroll_db`
4. Open the **Query Tool** on `Bankroll_db`
5. Open `backend/config/schema.sql` and paste/run it
6. You should see tables: `customers`, `accounts`, `transactions`, `transfers`, `loans`

---

### Step 2 — Backend (Node.js + Express)
```bash
# Navigate to backend folder
cd backend

# Install dependencies
npm install

# Create your .env file
cp .env.example .env
```

Edit `.env` and set your PostgreSQL password:
```
DB_PASSWORD=your_actual_postgres_password
```

Start the server:
```bash
# Development (auto-restarts on changes)
npx nodemon server.js

# OR production
node server.js
```

Server runs at: **http://localhost:5000**
Health check: **http://localhost:5000/api/health**

---

### Step 3 — Frontend
No build step needed! Open `frontend/index.html` in your browser.

**Options:**
- **VS Code Live Server** — right-click `index.html` → *Open with Live Server* (runs on port 5500)
- **Direct file** — double-click `index.html` (CORS is allowed for `file://`)
- **Simple HTTP server**: `npx serve frontend` then visit `http://localhost:3000`

**Demo Login:**
- Email: `john@Bankroll.com`
- Password: `password123`

---

## 🔌 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | ❌ | Register new customer |
| POST | `/api/auth/login` | ❌ | Login, receive JWT |
| GET | `/api/customers` | ✅ | List all customers |
| POST | `/api/customers` | ✅ | Add customer |
| DELETE | `/api/customers/:id` | ✅ | Delete customer |
| GET | `/api/accounts` | ✅ | List all accounts |
| POST | `/api/accounts` | ✅ | Open new account |
| GET | `/api/transactions` | ✅ | List transactions |
| POST | `/api/transactions` | ✅ | Record deposit/withdrawal |
| POST | `/api/transactions/transfer` | ✅ | Transfer between accounts |
| GET | `/api/loans` | ✅ | List loans |
| POST | `/api/loans` | ✅ | Apply for loan |
| PUT | `/api/loans/:id` | ✅ | Approve/reject loan |
| GET | `/api/reports/summary` | ✅ | Dashboard stats |

**Auth header format:**
```
Authorization: Bearer <your_jwt_token>
```

---

## 📦 Backend Dependencies

| Package | Purpose |
|---------|---------|
| `express` | Web framework / routing |
| `pg` | PostgreSQL client (node-postgres) |
| `bcryptjs` | Password hashing |
| `jsonwebtoken` | JWT auth tokens |
| `cors` | Cross-Origin Resource Sharing |
| `dotenv` | Environment variable loading |
| `nodemon` | Auto-restart on file changes (dev) |

---

## 📱 Responsive Breakpoints

| Breakpoint | Layout |
|-----------|--------|
| `> 1024px` | Full sidebar + 4-col stats grid |
| `768–1024px` | Sidebar + 2-col stats |
| `< 768px` | Off-canvas drawer + bottom navigation |
| `< 480px` | 2-col stats, stacked forms |
| `< 360px` | 1-col, minimal bottom nav |

---

## 🔒 Security Notes
- Passwords are hashed with **bcrypt** (10 salt rounds)
- All protected routes require a valid **JWT** in the `Authorization` header
- Transfers use **PostgreSQL transactions** (atomic — either both accounts update or neither does)
- Never commit your `.env` file to Git — add it to `.gitignore`
