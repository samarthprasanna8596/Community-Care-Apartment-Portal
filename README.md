# Shivaganga Silverline – Community Care & Apartment Management System

**Shivaganga Silverline Apartments**  
3rd Cross Road, Opposite To KSIT College, Raghuvanahalli, Bengaluru, Karnataka – 560062  
*"One Community. One Platform. Better Living."*

A responsive, role-based residential apartment management and complaint resolution platform engineered for **Shivaganga Silverline Apartments** (120 premium residences across Blocks A, B, C, and D). It replaces manual registers and ad-hoc messaging with a centralized digital command system connecting residents, on-site maintenance staff, and estate management.

---

## 🌟 Executive Overview

- **Public Community Portal:** Architectural entrance hero section, community overview, service catalog, live database telemetry, 4-step resolution process, amenity booking, and 24/7 Bengaluru emergency directory.
- **Resident Portal (Manager-Approved Access):** Resident access requests via email, manager approval before first-time password setup, instant complaint lodging across 7 problem modules, photo/video evidence attachment, automatic unique ticket IDs (`SSL-2026-XXXX`), visual 7-stage resolution timeline, downloadable maintenance invoices & receipts with instant UPI payment, digital visitor gate passes, and 1–5 star service feedback.
- **Estate Manager Administrative Portal (Restricted Access):** Centralized complaint triage table, multi-parameter filtering, staff assignment with technician workload tracking, resident access request approvals, resident directory & account controls, society broadcast announcements, maintenance billing & expense ledger, and an immutable audit trail.

---

## 📁 Project Structure

```text
Somu_Project/
├── start_server.py               # Local entry point (runs Flask on [http://127.0.0.1:8000](http://127.0.0.1:8000))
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
