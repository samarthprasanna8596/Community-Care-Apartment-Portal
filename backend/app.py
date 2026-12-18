import os
import sys
import json
import queue
import random
import uuid
from datetime import datetime, timedelta

# Ensure backend directory is in path
sys.path.insert(0, os.path.dirname(__file__))

try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))
except ImportError:
    pass

from flask import Flask, request, jsonify, send_from_directory, Response
from flask_cors import CORS
from database import get_db, init_db
from auth import (
    hash_password, verify_password, create_access_token,
    decode_access_token, get_user_from_token,
    process_send_otp, process_verify_otp, process_reset_password,
    generate_otp_code, hash_otp, get_otp_expiry,
    sync_google_form_residents, process_google_form_register
)

app = Flask(__name__, static_folder="../public", static_url_path="")
CORS(app)

# Ensure database schema is migrated and sync any Google Form residents on startup
try:
    init_db()
    sync_google_form_residents()
except Exception as startup_err:
    print(f"[Startup Sync WARN] {repr(startup_err)}", flush=True)

PUBLIC_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public")
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Event subscribers for Server-Sent Events (SSE)
event_subscribers = []

def broadcast_event(event_dict):
    """Pushes a real-time event to all connected browsers."""
    dead_queues = []
    for q in event_subscribers:
        try:
            q.put_nowait(event_dict)
        except Exception:
            dead_queues.append(q)
    for dq in dead_queues:
        if dq in event_subscribers:
            event_subscribers.remove(dq)

# ----------------- SSE Real-time Endpoint -----------------
@app.route("/api/events")
def sse_events():
    q = queue.Queue(maxsize=100)
    event_subscribers.append(q)

    def event_stream():
        yield f"data: {json.dumps({'type': 'CONNECTED', 'message': 'Live Connected to Shivaganga Silverline'})}\n\n"
        try:
            while True:
                try:
                    data = q.get(timeout=25)
                    yield f"data: {json.dumps(data)}\n\n"
                except queue.Empty:
                    yield ": heartbeat\n\n"
        except GeneratorExit:
            if q in event_subscribers:
                event_subscribers.remove(q)

    return Response(
        event_stream(),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive"
        }
    )

# ----------------- Auth Routes -----------------
@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    phone = data.get("phone", "").strip()
    password = data.get("password", "")
    block = data.get("block", "").strip()
    flat_number = data.get("flat_number", "").strip()

    if not (name and email and phone and password and block and flat_number):
        return jsonify({"error": "All fields are required"}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM users WHERE email = ?", (email,))
    if cursor.fetchone():
        conn.close()
        return jsonify({"error": "Email is already registered"}), 400

    pwd_hash = hash_password(password)
    cursor.execute('''
    INSERT INTO users (name, email, phone, password_hash, role, block, flat_number, house_no, is_verified, is_active)
    VALUES (?, ?, ?, ?, 'resident', ?, ?, ?, 1, 1)
    ''', (name, email, phone, pwd_hash, block, flat_number, flat_number))
    user_id = cursor.lastrowid

    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('resident', ?, 'Welcome to Shivaganga Silverline', 'Your resident profile has been successfully set up.', 'Account', '/profile')
    ''', (user_id,))

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'resident', 'REGISTER', ?, 'New resident registered successfully.')
    ''', (name, f"{block} - {flat_number}"))

    conn.commit()
    conn.close()

    token = create_access_token({"sub": user_id, "email": email, "role": "resident", "name": name, "block": block, "flat": flat_number})
    return jsonify({
        "success": True,
        "token": token,
        "user": {
            "id": user_id,
            "name": name,
            "email": email,
            "phone": phone,
            "role": "resident",
            "block": block,
            "flat_number": flat_number,
            "house_no": flat_number
        }
    })

@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")
    role_requested = data.get("role", "resident")

    if not (email and password):
        return jsonify({"error": "Email and password are required"}), 400

    # Sync Google Form Sheet residents so newly submitted users can log in immediately
    sync_google_form_residents()

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, email, phone, password_hash, role, block, flat_number, house_no, is_active, is_verified FROM users WHERE email = ?", (email,))
    user = cursor.fetchone()
    conn.close()

    if not user or not verify_password(password, user["password_hash"]):
        return jsonify({"error": "Invalid email or password"}), 401

    if not user["is_active"]:
        return jsonify({"error": "Account is deactivated. Please contact management."}), 403

    if role_requested == "manager" and user["role"] != "manager":
        return jsonify({"error": "Access denied. Manager credentials required."}), 403

    token = create_access_token({
        "sub": user["id"],
        "email": user["email"],
        "role": user["role"],
        "name": user["name"],
        "block": user["block"],
        "flat": user["flat_number"]
    })

    return jsonify({
        "success": True,
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "phone": user["phone"],
            "role": user["role"],
            "block": user["block"],
            "flat_number": user["flat_number"],
            "house_no": user["house_no"]
        }
    })

@app.route("/api/auth/sync-form", methods=["POST"])
def sync_form():
    result = sync_google_form_residents()
    return jsonify(result), 200

@app.route("/api/auth/google-form-register", methods=["POST"])
def google_form_register():
    data = request.get_json(silent=True) or {}
    secret = request.headers.get("X-Form-Secret", "")
    payload, status = process_google_form_register(data, secret)
    return jsonify(payload), status

@app.route("/api/auth/send-otp", methods=["POST"])
def send_otp():
    data = request.get_json(silent=True) or {}
    payload, status = process_send_otp(data.get("email", ""), data.get("purpose", "reset_password"))
    return jsonify(payload), status

@app.route("/api/auth/verify-otp", methods=["POST"])
def verify_otp():
    data = request.get_json(silent=True) or {}
    payload, status = process_verify_otp(data.get("email", ""), data.get("otp", ""))
    return jsonify(payload), status

@app.route("/api/auth/forgot-password", methods=["POST"])
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = data.get("email", "").strip().lower()
    if not email:
        return jsonify({"error": "Email is required"}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name FROM users WHERE email = ?", (email,))
    user = cursor.fetchone()
    if not user:
        conn.close()
        return jsonify({"error": "No account found with this email"}), 404

    otp = generate_otp_code()
    otp_hash = hash_otp(otp)
    expires_at = get_otp_expiry()

    cursor.execute(
        "UPDATE users SET otp_code = ?, otp_expires_at = ?, otp_attempts = 0 WHERE id = ?",
        (otp_hash, expires_at, user["id"]),
    )
    conn.commit()
    conn.close()

    return jsonify({
        "success": True,
        "message": f"Verification code sent to {email}.",
        "demo_otp": otp
    })

@app.route("/api/auth/reset-password", methods=["POST"])
def reset_password():
    data = request.get_json(silent=True) or {}
    payload, status = process_reset_password(
        data.get("email", ""),
        data.get("otp", ""),
        data.get("new_password", ""),
    )
    return jsonify(payload), status

@app.route("/api/auth/me", methods=["GET"])
def get_me():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return jsonify({"error": "Unauthorized"}), 401
    return jsonify({"user": user})

# ----------------- Complaints Routes -----------------
@app.route("/api/complaints", methods=["GET"])
def get_complaints():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    block = request.args.get("block", "").strip()
    flat = request.args.get("flat", "").strip()
    priority = request.args.get("priority", "").strip()
    status = request.args.get("status", "").strip()

    conn = get_db()
    cursor = conn.cursor()

    query = "SELECT * FROM complaints WHERE 1=1"
    args = []

    if user and user.get("role") == "resident":
        query += " AND user_id = ?"
        args.append(user["id"])
    elif not user:
        conn.close()
        return jsonify({"error": "Unauthorized"}), 401

    if search:
        query += " AND (ticket_id LIKE ? OR title LIKE ? OR description LIKE ? OR resident_name LIKE ?)"
        term = f"%{search}%"
        args.extend([term, term, term, term])

    if category:
        query += " AND category = ?"
        args.append(category)

    if block:
        query += " AND block = ?"
        args.append(block)

    if flat:
        query += " AND flat_number = ?"
        args.append(flat)

    if priority:
        query += " AND priority = ?"
        args.append(priority)

    if status:
        query += " AND status = ?"
        args.append(status)

    query += " ORDER BY created_at DESC"
    cursor.execute(query, tuple(args))
    complaints_list = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return jsonify({"complaints": complaints_list})

@app.route("/api/complaints", methods=["POST"])
def create_complaint():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.get_json(silent=True) or {}
    category = data.get("category", "").strip()
    title = data.get("title", "").strip()
    description = data.get("description", "").strip()
    priority = data.get("priority", "Medium").strip()
    block = (data.get("block") or user.get("block") or "").strip()
    flat = (data.get("flat_number") or user.get("flat_number") or user.get("house_no") or "Unit").strip()
    photo_url = data.get("photo_url", "")
    is_confidential = 1 if data.get("is_confidential") else 0

    if not (category and title and description):
        return jsonify({"error": "Category, title, and description are required"}), 400

    rand_num = random.randint(1050, 9999)
    ticket_id = f"SSL-2026-{rand_num}"

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    INSERT INTO complaints (
        ticket_id, user_id, resident_name, block, flat_number,
        category, title, description, priority, status, photo_url, is_confidential
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', ?, ?)
    ''', (ticket_id, user["id"], user["name"], block, flat, category, title, description, priority, photo_url, is_confidential))
    complaint_id = cursor.lastrowid

    cursor.execute('''
    INSERT INTO complaint_updates (complaint_id, updated_by_name, updated_by_role, status_from, status_to, note)
    VALUES (?, ?, 'resident', NULL, 'Submitted', 'Ticket lodged by resident via Community Care Portal.')
    ''', (complaint_id, user["name"]))

    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('manager', NULL, ?, ?, 'Complaint', ?)
    ''', (f"New {priority} Complaint: {title[:35]}...", f"{user['name']} ({block} {flat}) reported: {title}", f"/complaints/{ticket_id}"))

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'resident', 'CREATE_COMPLAINT', ?, ?)
    ''', (user["name"], ticket_id, f"Category: {category}, Priority: {priority}"))

    conn.commit()
    cursor.execute("SELECT * FROM complaints WHERE id = ?", (complaint_id,))
    new_complaint = dict(cursor.fetchone())
    conn.close()

    # Real-time Broadcast
    broadcast_event({
        "type": "NEW_COMPLAINT",
        "complaint": new_complaint,
        "ticket_id": ticket_id
    })

    return jsonify({"success": True, "ticket_id": ticket_id, "complaint": new_complaint}), 201

@app.route("/api/complaints/<id_or_ticket>", methods=["GET"])
def get_complaint_detail(id_or_ticket):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM complaints WHERE id = ? OR ticket_id = ?", (id_or_ticket, id_or_ticket))
    complaint = cursor.fetchone()
    if not complaint:
        conn.close()
        return jsonify({"error": "Complaint not found"}), 404

    complaint_dict = dict(complaint)
    if user["role"] == "resident" and complaint_dict["user_id"] != user["id"]:
        conn.close()
        return jsonify({"error": "Forbidden"}), 403

    cursor.execute("SELECT * FROM complaint_updates WHERE complaint_id = ? ORDER BY created_at ASC", (complaint_dict["id"],))
    updates = [dict(u) for u in cursor.fetchall()]

    cursor.execute("SELECT * FROM feedback WHERE complaint_id = ?", (complaint_dict["id"],))
    feedback = cursor.fetchone()
    conn.close()

    return jsonify({
        "complaint": complaint_dict,
        "timeline": updates,
        "feedback": dict(feedback) if feedback else None
    })

@app.route("/api/complaints/<id_or_ticket>/status", methods=["PATCH"])
def update_status(id_or_ticket):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    data = request.get_json(silent=True) or {}
    new_status = data.get("status", "").strip()
    note = data.get("note", "").strip() or f"Status changed to {new_status}"
    expected_resolution = data.get("expected_resolution")
    is_internal = 1 if data.get("is_internal") else 0

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM complaints WHERE id = ? OR ticket_id = ?", (id_or_ticket, id_or_ticket))
    complaint = cursor.fetchone()
    if not complaint:
        conn.close()
        return jsonify({"error": "Complaint not found"}), 404

    old_status = complaint["status"]
    resolved_at = datetime.now().strftime('%Y-%m-%d %H:%M:%S') if new_status in ["Resolved", "Closed"] and not complaint["resolved_at"] else complaint["resolved_at"]
    closed_at = datetime.now().strftime('%Y-%m-%d %H:%M:%S') if new_status == "Closed" else complaint["closed_at"]

    cursor.execute('''
    UPDATE complaints 
    SET status = ?, 
        expected_resolution = COALESCE(?, expected_resolution),
        resolution_notes = COALESCE(?, resolution_notes),
        resolved_at = ?,
        closed_at = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    ''', (new_status, expected_resolution, note if new_status in ["Resolved", "Closed"] else None, resolved_at, closed_at, complaint["id"]))

    cursor.execute('''
    INSERT INTO complaint_updates (complaint_id, updated_by_name, updated_by_role, status_from, status_to, note, is_internal)
    VALUES (?, ?, 'manager', ?, ?, ?, ?)
    ''', (complaint["id"], user["name"], old_status, new_status, note, is_internal))

    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('resident', ?, ?, ?, 'Complaint', ?)
    ''', (complaint["user_id"], f"Complaint {complaint['ticket_id']} Updated", f"Status changed to '{new_status}': {note}", f"/complaints/{complaint['ticket_id']}"))

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'UPDATE_STATUS', ?, ?)
    ''', (user["name"], complaint["ticket_id"], f"{old_status} -> {new_status}. Note: {note}"))

    conn.commit()
    cursor.execute("SELECT * FROM complaints WHERE id = ?", (complaint["id"],))
    updated_complaint = dict(cursor.fetchone())
    conn.close()

    broadcast_event({
        "type": "COMPLAINT_STATUS_UPDATED",
        "ticket_id": complaint["ticket_id"],
        "status": new_status,
        "note": note,
        "complaint": updated_complaint
    })

    return jsonify({"success": True, "complaint": updated_complaint})

@app.route("/api/complaints/<id_or_ticket>/assign", methods=["PATCH"])
def assign_staff(id_or_ticket):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    data = request.get_json(silent=True) or {}
    staff_id = data.get("staff_id")
    expected_resolution = data.get("expected_resolution")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM staff WHERE id = ?", (staff_id,))
    staff = cursor.fetchone()
    if not staff:
        conn.close()
        return jsonify({"error": "Staff member not found"}), 404

    cursor.execute("SELECT * FROM complaints WHERE id = ? OR ticket_id = ?", (id_or_ticket, id_or_ticket))
    complaint = cursor.fetchone()
    if not complaint:
        conn.close()
        return jsonify({"error": "Complaint not found"}), 404

    old_status = complaint["status"]
    new_status = "Assigned" if old_status in ["Submitted", "Acknowledged"] else old_status

    cursor.execute('''
    UPDATE complaints 
    SET assigned_staff_id = ?, 
        assigned_staff_name = ?,
        status = ?,
        expected_resolution = COALESCE(?, expected_resolution),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    ''', (staff["id"], staff["name"], new_status, expected_resolution, complaint["id"]))

    cursor.execute("UPDATE staff SET active_tasks = active_tasks + 1 WHERE id = ?", (staff["id"],))

    note = f"Assigned to {staff['name']} ({staff['trade']}). Contact: {staff['phone']}."
    cursor.execute('''
    INSERT INTO complaint_updates (complaint_id, updated_by_name, updated_by_role, status_from, status_to, note)
    VALUES (?, ?, 'manager', ?, ?, ?)
    ''', (complaint["id"], user["name"], old_status, new_status, note))

    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('resident', ?, ?, ?, 'Complaint', ?)
    ''', (complaint["user_id"], f"Staff Assigned: {staff['name']}", f"Your ticket {complaint['ticket_id']} has been assigned to {staff['name']} ({staff['trade']}).", f"/complaints/{complaint['ticket_id']}"))

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'ASSIGN_STAFF', ?, ?)
    ''', (user["name"], complaint["ticket_id"], f"Assigned to {staff['name']} ({staff['trade']})"))

    conn.commit()
    cursor.execute("SELECT * FROM complaints WHERE id = ?", (complaint["id"],))
    updated_complaint = dict(cursor.fetchone())
    conn.close()

    broadcast_event({
        "type": "STAFF_ASSIGNED",
        "ticket_id": complaint["ticket_id"],
        "assigned_staff": staff["name"],
        "complaint": updated_complaint
    })

    return jsonify({"success": True, "complaint": updated_complaint})

@app.route("/api/complaints/<id_or_ticket>/feedback", methods=["POST"])
def submit_feedback(id_or_ticket):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.get_json(silent=True) or {}
    rating = int(data.get("rating", 5))
    comments = data.get("comments", "").strip()
    recurring = 1 if data.get("recurring_issue") else 0
    suggestions = data.get("suggestions", "").strip()

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM complaints WHERE id = ? OR ticket_id = ?", (id_or_ticket, id_or_ticket))
    complaint = cursor.fetchone()
    if not complaint:
        conn.close()
        return jsonify({"error": "Complaint not found"}), 404

    cursor.execute('''
    INSERT INTO feedback (complaint_id, user_id, resident_name, flat, category, rating, comments, recurring_issue, suggestions)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (complaint["id"], user["id"], user["name"], f"{complaint['block']} {complaint['flat_number']}", complaint["category"], rating, comments, recurring, suggestions))

    if complaint["status"] == "Resolved":
        cursor.execute("UPDATE complaints SET status = 'Closed', closed_at = CURRENT_TIMESTAMP WHERE id = ?", (complaint["id"],))
        cursor.execute('''
        INSERT INTO complaint_updates (complaint_id, updated_by_name, updated_by_role, status_from, status_to, note)
        VALUES (?, ?, 'resident', 'Resolved', 'Closed', ?)
        ''', (complaint["id"], user["name"], f"Resident submitted {rating}-star rating: '{comments}'."))

    if complaint["assigned_staff_id"]:
        cursor.execute('''
        UPDATE staff 
        SET completed_tasks = completed_tasks + 1,
            active_tasks = MAX(0, active_tasks - 1)
        WHERE id = ?
        ''', (complaint["assigned_staff_id"],))

    conn.commit()
    conn.close()

    return jsonify({"success": True, "message": "Feedback submitted successfully."})

# ----------------- Stats Route -----------------
@app.route("/api/stats", methods=["GET"])
def get_stats():
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*) FROM users WHERE role = 'resident' AND is_active = 1")
    total_residents = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM complaints")
    total_complaints = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM complaints WHERE status IN ('Submitted', 'Acknowledged')")
    pending_complaints = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM complaints WHERE status IN ('Assigned', 'In Progress', 'Waiting for Parts')")
    in_progress_complaints = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM complaints WHERE status IN ('Resolved', 'Closed')")
    resolved_complaints = cursor.fetchone()[0]

    today_str = datetime.now().strftime('%Y-%m-%d')
    cursor.execute("SELECT COUNT(*) FROM complaints WHERE DATE(created_at) = ?", (today_str,))
    new_today = cursor.fetchone()[0]

    cursor.execute('''
    SELECT COUNT(*) FROM complaints 
    WHERE expected_resolution IS NOT NULL 
      AND expected_resolution < CURRENT_TIMESTAMP 
      AND status NOT IN ('Resolved', 'Closed')
    ''')
    overdue_complaints = cursor.fetchone()[0]

    cursor.execute("SELECT created_at, resolved_at FROM complaints WHERE resolved_at IS NOT NULL")
    res_rows = cursor.fetchall()
    total_diff_hours = 0
    count_res = 0
    for r in res_rows:
        try:
            t1 = datetime.strptime(r[0].split('.')[0], '%Y-%m-%d %H:%M:%S')
            t2 = datetime.strptime(r[1].split('.')[0], '%Y-%m-%d %H:%M:%S')
            diff = (t2 - t1).total_seconds() / 3600.0
            if diff > 0:
                total_diff_hours += diff
                count_res += 1
        except Exception:
            pass
    
    avg_resolution_time = round(total_diff_hours / count_res, 1) if count_res > 0 else 0.0

    cursor.execute("SELECT category, COUNT(*) as count FROM complaints GROUP BY category")
    category_counts = {r['category']: r['count'] for r in cursor.fetchall()}

    categories_all = [
        "Plumbing and Water Supply",
        "Electrical and Power Backup",
        "Elevators and Common Infrastructure",
        "Security and Parking",
        "Housekeeping and Hygiene",
        "Noise, Pets and Community Etiquette",
        "Administrative and Communication Issues"
    ]
    formatted_categories = [{"category": cat, "count": category_counts.get(cat, 0)} for cat in categories_all]

    cursor.execute("SELECT SUM(amount) FROM maintenance_invoices WHERE status = 'Paid'")
    total_collected = cursor.fetchone()[0] or 0.0

    cursor.execute("SELECT SUM(amount) FROM maintenance_invoices WHERE status IN ('Pending', 'Overdue')")
    total_pending = cursor.fetchone()[0] or 0.0

    cursor.execute("SELECT SUM(amount) FROM maintenance_expenses")
    total_expenses = cursor.fetchone()[0] or 0.0

    cursor.execute("SELECT COUNT(*) FROM staff WHERE status = 'On Duty'")
    active_staff = cursor.fetchone()[0]

    conn.close()

    return jsonify({
        "total_residents": total_residents,
        "total_complaints": total_complaints,
        "pending_complaints": pending_complaints,
        "in_progress_complaints": in_progress_complaints,
        "resolved_complaints": resolved_complaints,
        "new_today": new_today,
        "overdue_complaints": overdue_complaints,
        "avg_resolution_time_hours": avg_resolution_time,
        "resolution_rate_percent": round((resolved_complaints / total_complaints * 100), 1) if total_complaints > 0 else 0.0,
        "categories": formatted_categories,
        "financials": {
            "total_collected": total_collected,
            "total_pending": total_pending,
            "total_expenses": total_expenses,
            "collection_rate": round(total_collected / (total_collected + total_pending) * 100, 1) if (total_collected + total_pending) > 0 else 0
        },
        "active_staff_count": active_staff
    })

# ----------------- Notices Routes -----------------
@app.route("/api/notices", methods=["GET"])
def get_notices():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    SELECT * FROM notices 
    ORDER BY 
      CASE priority 
        WHEN 'Urgent / Emergency' THEN 1 
        WHEN 'Important' THEN 2 
        ELSE 3 
      END, 
      created_at DESC
    ''')
    notices = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify({"notices": notices})

@app.route("/api/notices", methods=["POST"])
def create_notice():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    data = request.get_json(silent=True) or {}
    title = data.get("title", "").strip()
    category = data.get("category", "General").strip()
    content = data.get("content", "").strip()
    priority = data.get("priority", "Normal").strip()
    target_audience = data.get("target_audience", "All Residents").strip()
    expires_at = data.get("expires_at")
    attachment_url = data.get("attachment_url")

    if not (title and content):
        return jsonify({"error": "Title and content are required"}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    INSERT INTO notices (title, category, content, priority, target_audience, attachment_url, posted_by, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (title, category, content, priority, target_audience, attachment_url, user["name"], expires_at))
    notice_id = cursor.lastrowid

    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('resident', NULL, ?, ?, 'Notice', ?)
    ''', (f"Notice: {title[:40]}", content[:80] + "...", f"/notices/{notice_id}"))

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'PUBLISH_NOTICE', ?, ?)
    ''', (user["name"], title, f"Category: {category}, Priority: {priority}"))

    conn.commit()
    cursor.execute("SELECT * FROM notices WHERE id = ?", (notice_id,))
    notice = dict(cursor.fetchone())
    conn.close()

    broadcast_event({
        "type": "NEW_NOTICE",
        "notice": notice,
        "message": f"New Notice: {title}"
    })

    return jsonify({"success": True, "notice": notice}), 201

@app.route("/api/notices/<int:notice_id>", methods=["DELETE"])
def delete_notice(notice_id):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM notices WHERE id = ?", (notice_id,))
    conn.commit()
    conn.close()

    return jsonify({"success": True, "message": "Notice deleted."})

# ----------------- Maintenance & Finances -----------------
@app.route("/api/maintenance/invoices", methods=["GET"])
def get_invoices():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    status = request.args.get("status", "")
    month = request.args.get("month", "")

    conn = get_db()
    cursor = conn.cursor()
    query = "SELECT * FROM maintenance_invoices WHERE 1=1"
    args = []

    if user["role"] == "resident":
        query += " AND user_id = ?"
        args.append(user["id"])

    if status:
        query += " AND status = ?"
        args.append(status)

    if month:
        query += " AND month = ?"
        args.append(month)

    query += " ORDER BY created_at DESC"
    cursor.execute(query, tuple(args))
    invoices = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return jsonify({"invoices": invoices})

@app.route("/api/maintenance/pay", methods=["POST"])
def pay_invoice():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.get_json(silent=True) or {}
    invoice_id = data.get("invoice_id")
    payment_method = data.get("payment_method", "UPI")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM maintenance_invoices WHERE id = ?", (invoice_id,))
    invoice = cursor.fetchone()
    if not invoice:
        conn.close()
        return jsonify({"error": "Invoice not found"}), 404

    if user["role"] == "resident" and invoice["user_id"] != user["id"]:
        conn.close()
        return jsonify({"error": "Forbidden"}), 403

    txn_ref = f"TXN-{payment_method.upper()}-{random.randint(10000000, 99999999)}"
    paid_at = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

    cursor.execute('''
    UPDATE maintenance_invoices
    SET status = 'Paid',
        paid_at = ?,
        payment_method = ?,
        transaction_ref = ?
    WHERE id = ?
    ''', (paid_at, payment_method, txn_ref, invoice_id))

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, ?, 'PAYMENT_RECORDED', ?, ?)
    ''', (user["name"], user["role"], invoice["invoice_number"], f"Paid ₹{invoice['amount']} via {payment_method}. Txn: {txn_ref}"))

    conn.commit()
    cursor.execute("SELECT * FROM maintenance_invoices WHERE id = ?", (invoice_id,))
    updated_inv = dict(cursor.fetchone())
    conn.close()

    return jsonify({
        "success": True,
        "message": f"Payment of ₹{invoice['amount']} successful!",
        "invoice": updated_inv
    })

@app.route("/api/maintenance/generate", methods=["POST"])
def generate_invoices():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    data = request.get_json(silent=True) or {}
    month = data.get("month", datetime.now().strftime('%B %Y'))
    amount = float(data.get("amount", 3500.00))
    water_charges = float(data.get("water_charges", 450.00))
    sinking_fund = float(data.get("sinking_fund", 300.00))
    due_date = data.get("due_date", (datetime.now().replace(day=20)).strftime('%Y-%m-%d'))

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, block, flat_number FROM users WHERE role = 'resident' AND is_active = 1")
    residents = cursor.fetchall()

    generated_count = 0
    for r in residents:
        inv_no = f"INV-{datetime.now().strftime('%Y%m')}-{r['flat_number'].replace('-', '')}"
        try:
            cursor.execute('''
            INSERT INTO maintenance_invoices (
                invoice_number, user_id, resident_name, block, flat_number,
                month, amount, water_charges, sinking_fund, due_date, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
            ''', (inv_no, r["id"], r["name"], r["block"], r["flat_number"], month, amount, water_charges, sinking_fund, due_date))
            generated_count += 1
        except Exception:
            pass

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'GENERATE_INVOICES', ?, ?)
    ''', (user["name"], month, f"Generated {generated_count} invoices of ₹{amount} each."))

    conn.commit()
    conn.close()

    return jsonify({"success": True, "message": f"Successfully generated {generated_count} invoices for {month}."})

@app.route("/api/maintenance/expenses", methods=["GET"])
def get_expenses():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM maintenance_expenses ORDER BY expense_date DESC")
    expenses = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify({"expenses": expenses})

@app.route("/api/maintenance/expenses", methods=["POST"])
def add_expense():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    data = request.get_json(silent=True) or {}
    title = data.get("title", "").strip()
    category = data.get("category", "General Maintenance").strip()
    amount = float(data.get("amount", 0.0))
    expense_date = data.get("expense_date", datetime.now().strftime('%Y-%m-%d'))
    vendor = data.get("vendor", "").strip()
    invoice_ref = data.get("invoice_ref", "")
    notes = data.get("notes", "")

    if not (title and amount > 0 and vendor):
        return jsonify({"error": "Title, valid amount, and vendor are required"}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    INSERT INTO maintenance_expenses (title, category, amount, expense_date, vendor, invoice_ref, recorded_by, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (title, category, amount, expense_date, vendor, invoice_ref, user["name"], notes))

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'RECORD_EXPENSE', ?, ?)
    ''', (user["name"], title, f"Amount: ₹{amount}, Vendor: {vendor}"))

    conn.commit()
    conn.close()

    return jsonify({"success": True, "message": "Expense recorded successfully."})

# ----------------- Staff Routes -----------------
@app.route("/api/staff", methods=["GET"])
def get_staff():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM staff ORDER BY trade ASC, name ASC")
    staff_list = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify({"staff": staff_list})

@app.route("/api/staff", methods=["POST"])
def add_staff():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    data = request.get_json(silent=True) or {}
    name = data.get("name", "").strip()
    trade = data.get("trade", "").strip()
    phone = data.get("phone", "").strip()
    shift = data.get("shift", "Day (8 AM - 6 PM)").strip()

    if not (name and trade and phone):
        return jsonify({"error": "Name, trade, and phone are required"}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    INSERT INTO staff (name, trade, phone, shift, status)
    VALUES (?, ?, ?, ?, 'On Duty')
    ''', (name, trade, phone, shift))
    staff_id = cursor.lastrowid

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'ADD_STAFF', ?, ?)
    ''', (user["name"], name, f"Trade: {trade}, Shift: {shift}"))

    conn.commit()
    cursor.execute("SELECT * FROM staff WHERE id = ?", (staff_id,))
    new_staff = dict(cursor.fetchone())
    conn.close()

    return jsonify({"success": True, "staff": new_staff}), 201

@app.route("/api/staff/<int:staff_id>", methods=["PATCH"])
def update_staff(staff_id):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    data = request.get_json(silent=True) or {}
    status = data.get("status")
    phone = data.get("phone")
    shift = data.get("shift")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    UPDATE staff
    SET status = COALESCE(?, status),
        phone = COALESCE(?, phone),
        shift = COALESCE(?, shift)
    WHERE id = ?
    ''', (status, phone, shift, staff_id))

    conn.commit()
    cursor.execute("SELECT * FROM staff WHERE id = ?", (staff_id,))
    updated = dict(cursor.fetchone())
    conn.close()

    return jsonify({"success": True, "staff": updated})

# ----------------- Residents Directory -----------------
@app.route("/api/residents", methods=["GET"])
def get_residents():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    block = request.args.get("block", "")
    conn = get_db()
    cursor = conn.cursor()

    query = "SELECT id, name, email, phone, role, block, flat_number, is_verified, is_active, created_at FROM users WHERE role = 'resident'"
    args = []
    if block:
        query += " AND block = ?"
        args.append(block)

    query += " ORDER BY block ASC, flat_number ASC"
    cursor.execute(query, tuple(args))
    residents = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return jsonify({"residents": residents})

@app.route("/api/residents/<int:resident_id>/toggle-active", methods=["PATCH"])
def toggle_active(resident_id):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, is_active FROM users WHERE id = ? AND role = 'resident'", (resident_id,))
    res = cursor.fetchone()
    if not res:
        conn.close()
        return jsonify({"error": "Resident not found"}), 404

    new_state = 0 if res["is_active"] else 1
    cursor.execute("UPDATE users SET is_active = ? WHERE id = ?", (new_state, resident_id))

    action_label = "DEACTIVATE_USER" if new_state == 0 else "ACTIVATE_USER"
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', ?, ?, ?)
    ''', (user["name"], action_label, res["name"], f"Account active state changed to {bool(new_state)}"))

    conn.commit()
    conn.close()

    return jsonify({"success": True, "is_active": new_state})

@app.route("/api/residents/<int:resident_id>/history", methods=["GET"])
def get_resident_history(resident_id):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM complaints WHERE user_id = ? ORDER BY created_at DESC", (resident_id,))
    complaints = [dict(r) for r in cursor.fetchall()]

    cursor.execute("SELECT * FROM maintenance_invoices WHERE user_id = ? ORDER BY created_at DESC", (resident_id,))
    invoices = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return jsonify({"complaints": complaints, "invoices": invoices})

# ----------------- Visitors & Gate Passes -----------------
@app.route("/api/visitors", methods=["GET"])
def get_visitors():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    conn = get_db()
    cursor = conn.cursor()
    query = "SELECT * FROM visitors WHERE 1=1"
    args = []

    if user["role"] == "resident":
        query += " AND flat_number = ?"
        args.append(user["flat_number"])

    query += " ORDER BY entry_time DESC LIMIT 50"
    cursor.execute(query, tuple(args))
    visitors = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return jsonify({"visitors": visitors})

@app.route("/api/visitors/pass", methods=["POST"])
def create_visitor_pass():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.get_json(silent=True) or {}
    visitor_name = data.get("visitor_name", "").strip()
    phone = data.get("phone", "").strip()
    purpose = data.get("purpose", "Guest").strip()
    vehicle_no = data.get("vehicle_no", "").strip()
    block = data.get("block", user.get("block", "Block A")).strip()
    flat = data.get("flat_number", user.get("flat_number", "A-101")).strip()

    if not (visitor_name and phone):
        return jsonify({"error": "Visitor name and phone are required"}), 400

    pass_code = f"VIS-{random.randint(10000, 99999)}"

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    INSERT INTO visitors (pass_code, visitor_name, phone, block, flat_number, purpose, vehicle_no, status, approved_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Expected', ?)
    ''', (pass_code, visitor_name, phone, block, flat, purpose, vehicle_no, user["name"]))

    conn.commit()
    cursor.execute("SELECT * FROM visitors WHERE pass_code = ?", (pass_code,))
    new_visitor = dict(cursor.fetchone())
    conn.close()

    return jsonify({"success": True, "pass_code": pass_code, "visitor": new_visitor})

# ----------------- Facilities Booking -----------------
FACILITIES = [
    {
        "id": "clubhouse_hall",
        "name": "Clubhouse Party Hall",
        "capacity": "80 Guests",
        "timing": "9 AM - 11 PM",
        "description": "Air-conditioned banquet space with audio system and dining setup for family celebrations.",
        "image": "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=800&q=80"
    },
    {
        "id": "badminton_court",
        "name": "Indoor Badminton Court",
        "capacity": "4 Players",
        "timing": "6 AM - 10 PM",
        "description": "Synthetic wooden indoor court with high-lumen floodlights and spectator seating.",
        "image": "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80"
    },
    {
        "id": "swimming_pool",
        "name": "Swimming Pool & Kid's Splash Deck",
        "capacity": "25 Swimmers",
        "timing": "6:30 AM - 8:30 PM",
        "description": "Ozone-filtered 25m lap pool with dedicated shallow deck and certified lifeguard supervision.",
        "image": "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=800&q=80"
    },
    {
        "id": "gym_fitness",
        "name": "Fitness Gymnasium & Aerobics Studio",
        "capacity": "20 Residents",
        "timing": "5:30 AM - 10:30 PM",
        "description": "Fully equipped gymnasium with treadmills, cross-trainers, and free weights.",
        "image": "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80"
    }
]

@app.route("/api/facilities", methods=["GET"])
def get_facilities():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM facility_bookings WHERE booking_date >= DATE('now') ORDER BY booking_date ASC, time_slot ASC")
    bookings = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return jsonify({"facilities": FACILITIES, "bookings": bookings})

@app.route("/api/facilities/book", methods=["POST"])
def book_facility():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.get_json(silent=True) or {}
    facility_name = data.get("facility_name", "").strip()
    booking_date = data.get("booking_date", "").strip()
    time_slot = data.get("time_slot", "").strip()
    notes = data.get("notes", "").strip()

    if not (facility_name and booking_date and time_slot):
        return jsonify({"error": "Facility, date, and time slot are required"}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    SELECT id FROM facility_bookings 
    WHERE facility_name = ? AND booking_date = ? AND time_slot = ? AND status = 'Confirmed'
    ''', (facility_name, booking_date, time_slot))
    if cursor.fetchone():
        conn.close()
        return jsonify({"error": "This time slot is already booked. Please choose another date or slot."}), 400

    cursor.execute('''
    INSERT INTO facility_bookings (user_id, resident_name, flat, facility_name, booking_date, time_slot, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, 'Confirmed', ?)
    ''', (user["id"], user["name"], f"{user['block']} {user['flat_number']}", facility_name, booking_date, time_slot, notes))

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'resident', 'BOOK_FACILITY', ?, ?)
    ''', (user["name"], facility_name, f"Date: {booking_date}, Slot: {time_slot}"))

    conn.commit()
    conn.close()

    return jsonify({"success": True, "message": f"{facility_name} reserved for {booking_date} ({time_slot})!"})

# ----------------- File Upload -----------------
@app.route("/api/upload", methods=["POST"])
def upload_file():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400
    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    ext = os.path.splitext(file.filename)[1].lower() or ".jpg"
    unique_name = f"{uuid.uuid4().hex[:12]}_{file.filename.replace(' ', '_')}"
    file_path = os.path.join(UPLOAD_DIR, unique_name)
    file.save(file_path)

    return jsonify({"success": True, "url": f"/uploads/{unique_name}", "filename": file.filename})

@app.route("/uploads/<path:filename>")
def serve_upload(filename):
    return send_from_directory(UPLOAD_DIR, filename)

# ----------------- Audit Logs & Notifications -----------------
@app.route("/api/audit-logs", methods=["GET"])
def get_audit_logs():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user or user["role"] != "manager":
        return jsonify({"error": "Manager access required"}), 403

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 100")
    logs = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return jsonify({"logs": logs})

@app.route("/api/notifications", methods=["GET"])
def get_notifications():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    role = user["role"] if user else "anonymous"
    user_id = user["id"] if user else None

    conn = get_db()
    cursor = conn.cursor()
    if role == "manager":
        cursor.execute("SELECT * FROM notifications WHERE recipient_role IN ('manager', 'all') ORDER BY created_at DESC LIMIT 30")
    elif role == "resident":
        cursor.execute('''
        SELECT * FROM notifications 
        WHERE recipient_user_id = ? OR recipient_role = 'all' OR (recipient_role = 'resident' AND recipient_user_id IS NULL)
        ORDER BY created_at DESC LIMIT 30
        ''', (user_id,))
    else:
        cursor.execute("SELECT * FROM notifications WHERE recipient_role = 'all' ORDER BY created_at DESC LIMIT 10")

    notifications = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return jsonify({"notifications": notifications})

# ----------------- Public Static Files -----------------
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_public(path):
    if path != "" and os.path.exists(os.path.join(PUBLIC_DIR, path)):
        return send_from_directory(PUBLIC_DIR, path)
    return send_from_directory(PUBLIC_DIR, "index.html")

# Initialize database
init_db()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
