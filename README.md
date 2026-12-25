# SHIVAGANGA SILVERLINE – COMMUNITY CARE & APARTMENT MANAGEMENT SYSTEM

**Apartment Name:** Shivaganga Silverline Apartments  
**Location:** 3rd Cross Road, Opposite To KSIT College, Raghuvanahalli, Bengaluru, Karnataka – 560062  
**Project Tagline:** *"One Community. One Platform. Better Living."*  
**Campus Size:** 120 Premium Residences across 4 Blocks (Block A, Block B, Block C, Block D)  

---

## 🌟 Executive Overview

**Shivaganga Silverline Community Care** is a modern, responsive, production-ready residential apartment management and complaint resolution platform. Exclusively engineered for Shivaganga Silverline Apartments in Bengaluru, it directly bridges residents, licensed on-site maintenance trades, and estate management through a centralized digital command system.

The system replaces manual registers and ad-hoc messaging with a structured, role-based workflow:
- **Public Community Portal:** Architectural entrance hero section, community overview, service catalog, live database telemetry, 4-step resolution process, amenity booking, and 24/7 Bengaluru emergency directory.
- **Resident Portal (Manager-Approved Access):** Resident access requests via Email or Google Sign-In, manager approval before first-time password setup, instant complaint lodging across 7 problem modules, photo/video evidence attachment, automatic unique ticket IDs (`SSL-2026-XXXX`), visual 7-stage resolution timeline, downloadable maintenance invoices & receipts with instant UPI payment, digital visitor gate passes, and 1–5 star service feedback.
- **Estate Manager Administrative Portal (Restricted Access):** Centralized complaint triage table, multi-parameter filtering, staff assignment with technician workload tracking, resident access request approvals, resident directory & account controls, society broadcast announcements, maintenance billing & expense ledger, and an immutable audit trail.

---

## 📁 Project Structure

```text
Somu_Project/
├── start_server.py               # Local entry point (runs Flask on http://127.0.0.1:8000)
├── test_suite.py                 # Integration test suite
├── requirements.txt              # Python dependencies
├── vercel.json                   # Vercel serverless & static routing config
├── api/
│   └── index.py                  # Vercel Python WSGI serverless entry point
├── backend/
│   ├── app.py                    # Flask application, API routes, SSE & static serving
│   ├── auth.py                   # JWT auth, password hashing & approval workflows
│   ├── database.py               # SQLite schema, migrations & baseline seeding
│   ├── websocket_manager.py      # WebSocket broadcast helper
│   ├── community_care.db         # SQLite database
│   ├── uploads/                  # Uploaded complaint photographs & attachments
│   └── routes/
│       └── auth_routes.py        # Auth & manager approval Flask Blueprint
└── frontend/
    ├── index.html                # Single-page React 18 / Tailwind / Babel entry
    ├── css/
    │   └── style.css             # Custom styling
    ├── images/                   # SVGs and entrance photography
    └── js/
        ├── api.js                # API client & SSE real-time event subscriber
        ├── app.jsx               # Main React router
        ├── components/           # Navbar, Hero, Auth modals, Emergency Directory, etc.
        └── pages/                # ResidentDashboard.jsx & ManagerDashboard.jsx
```

---

## 🚀 How to Run Locally

```powershell
# From the project root:
python start_server.py
```

The server initializes and verifies the SQLite database (`backend/community_care.db`), serves static assets from `frontend/`, handles uploads in `backend/uploads/`, and starts the multi-threaded Flask server at:
👉 **`http://127.0.0.1:8000`**

### Running the Integration Test Suite
```powershell
python test_suite.py
```

---

## 🏗️ Technology Stack

- **Frontend:** React 18, Tailwind CSS, Plus Jakarta Sans & Inter, Chart.js, Google Identity Services.
- **Backend:** Python 3 with Flask, Flask-CORS, PyJWT, Werkzeug security hashing (`scrypt`), `python-dotenv`.
- **Database:** SQLite relational database (`backend/community_care.db`) with Foreign Keys and schema migrations.
- **Real-Time Push:** Server-Sent Events (SSE) at `/api/events`.
- **Storage:** Uploaded complaint files stored in `backend/uploads/` and served at `/uploads/...`.
