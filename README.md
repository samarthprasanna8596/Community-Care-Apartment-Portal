# Shivaganga Silverline – Community Care & Apartment Management System

**Location:** 3rd Cross Road, Opposite To KSIT College, Raghuvanahalli, Bengaluru, Karnataka – 560062  
**Tagline:** *"One Community. One Platform. Better Living."*  
**Campus:** 120 residences across 4 blocks (Blocks A, B, C, and D)

A role-based residential apartment management and complaint resolution web portal built for **Shivaganga Silverline Apartments**. It connects residents, on-site maintenance staff, and estate management through a centralized platform.

---

## ✨ Key Features

- **Public Community Portal:** Hero showcase, community overview, service catalog, live telemetry, 4-step resolution process, amenity booking overview, and 24/7 emergency directory.
- **Resident Portal (Manager-Approved Access):** Residents submit an email access request, wait for Estate Manager approval, create their own password, and then log in to lodge complaints across 7 modules with photo/video evidence, track unique tickets (`SSL-2026-XXXX`) on a 7-stage timeline, view/pay maintenance invoices via UPI, generate digital visitor gate passes, and submit 1–5 star feedback.
- **Estate Manager Portal (Restricted Access):** Centralized complaint triage table with filtering, staff assignment and workload tracking, resident access request approval/rejection workflow, resident directory and account controls, society announcements, billing & expense ledger, and an audit log.

---

## 🛠️ Tech Stack & Tools Used

- **Frontend:** React 18, Tailwind CSS, Plus Jakarta Sans & Inter, Chart.js (served via `frontend/index.html` with no build step)
- **Backend:** Python 3, Flask, Flask-CORS, PyJWT, Werkzeug security hashing (`scrypt`), `python-dotenv`
- **Database:** SQLite (`backend/community_care.db`) with foreign keys and schema migrations
- **Real-Time Updates:** Server-Sent Events (SSE) at `/api/events` and WebSocket broadcast helper
- **File Storage:** Local complaint photo/attachment uploads in `backend/uploads/` served at `/uploads/...`
- **Deployment:** Vercel serverless configuration (`vercel.json` & `api/index.py`)
- **Development Tools:** Google Antigravity, Visual Studio Code, Git & GitHub

---

## 📁 Project Structure

```text
Community-Care-Apartment-Portal/
├── start_server.py               # Local server launcher ([http://127.0.0.1:8000](http://127.0.0.1:8000))
├── test_suite.py                 # Automated integration test suite
├── requirements.txt              # Python dependencies
├── vercel.json                   # Vercel routing & serverless config
├── api/
│   └── index.py                  # Vercel WSGI entry point
├── backend/
│   ├── app.py                    # Flask app, API routes, SSE & static serving
│   ├── auth.py                   # JWT auth, password hashing & approval logic
│   ├── database.py               # SQLite schema & migrations
│   ├── websocket_manager.py      # Real-time broadcast helper
│   ├── community_care.db         # SQLite database
│   ├── uploads/                  # Uploaded complaint attachments
│   └── routes/                   # Modular Flask Blueprints
└── frontend/
    ├── index.html                # React 18 / Tailwind entry point
    ├── css/style.css             # Custom styling
    ├── images/                   # SVGs & entrance photography
    └── js/
        ├── api.js                # API client & SSE subscriber
        ├── app.jsx               # Main router
        ├── components/           # Navbar, Hero, Auth modals, Directory, etc.
        └── pages/                # ResidentDashboard.jsx & ManagerDashboard.jsx
