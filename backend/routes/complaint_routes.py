import random
import os
from datetime import datetime, timedelta
from starlette.responses import JSONResponse
from starlette.requests import Request
from database import get_db
from auth import get_user_from_token
from websocket_manager import manager as ws_manager

async def get_complaints(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    params = request.query_params
    search = params.get("search", "").strip()
    category = params.get("category", "").strip()
    block = params.get("block", "").strip()
    flat = params.get("flat", "").strip()
    priority = params.get("priority", "").strip()
    status = params.get("status", "").strip()

    conn = get_db()
    cursor = conn.cursor()

    query = "SELECT * FROM complaints WHERE 1=1"
    args = []

    # If resident, only fetch their own complaints
    if user and user.get("role") == "resident":
        query += " AND user_id = ?"
        args.append(user["id"])
    elif not user:
        # Public cannot view complaints
        conn.close()
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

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
    rows = cursor.fetchall()

    complaints_list = [dict(r) for r in rows]
    conn.close()
    return JSONResponse({"complaints": complaints_list})

async def get_complaint_detail(request: Request):
    complaint_id = request.path_params.get("id")
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM complaints WHERE id = ? OR ticket_id = ?", (complaint_id, complaint_id))
    complaint = cursor.fetchone()

    if not complaint:
        conn.close()
        return JSONResponse({"error": "Complaint not found"}, status_code=404)

    complaint_dict = dict(complaint)

    # If resident, verify ownership
    if user["role"] == "resident" and complaint_dict["user_id"] != user["id"]:
        conn.close()
        return JSONResponse({"error": "Forbidden"}, status_code=403)

    # Fetch timeline updates
    cursor.execute('''
    SELECT * FROM complaint_updates 
    WHERE complaint_id = ? 
    ORDER BY created_at ASC
    ''', (complaint_dict["id"],))
    updates = [dict(u) for u in cursor.fetchall()]

    # Fetch feedback if any
    cursor.execute("SELECT * FROM feedback WHERE complaint_id = ?", (complaint_dict["id"],))
    feedback = cursor.fetchone()

    conn.close()
    return JSONResponse({
        "complaint": complaint_dict,
        "timeline": updates,
        "feedback": dict(feedback) if feedback else None
    })

async def create_complaint(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    category = data.get("category", "").strip()
    title = data.get("title", "").strip()
    description = data.get("description", "").strip()
    priority = data.get("priority", "Medium").strip()
    block = data.get("block", user.get("block", "Block A")).strip()
    flat = data.get("flat_number", user.get("flat_number", "A-101")).strip()
    photo_url = data.get("photo_url", "")
    is_confidential = 1 if data.get("is_confidential") else 0

    if not (category and title and description):
        return JSONResponse({"error": "Category, title, and description are required"}, status_code=400)

    # Generate unique ticket ID: SSL-2026-XXXX
    rand_num = random.randint(1050, 9999)
    ticket_id = f"SSL-2026-{rand_num}"

    conn = get_db()
    cursor = conn.cursor()

    cursor.execute('''
    INSERT INTO complaints (
        ticket_id, user_id, resident_name, block, flat_number,
        category, title, description, priority, status, photo_url, is_confidential
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', ?, ?)
    ''', (
        ticket_id, user["id"], user["name"], block, flat,
        category, title, description, priority, photo_url, is_confidential
    ))
    complaint_id = cursor.lastrowid

    # Add initial update entry
    cursor.execute('''
    INSERT INTO complaint_updates (complaint_id, updated_by_name, updated_by_role, status_from, status_to, note)
    VALUES (?, ?, 'resident', NULL, 'Submitted', 'Ticket lodged by resident via Community Care Portal.')
    ''', (complaint_id, user["name"]))

    # Add notification for manager
    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('manager', NULL, ?, ?, 'Complaint', ?)
    ''', (
        f"New {priority} Complaint: {title[:35]}...",
        f"{user['name']} ({block} {flat}) reported: {title}",
        f"/complaints/{ticket_id}"
    ))

    # Audit log
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'resident', 'CREATE_COMPLAINT', ?, ?)
    ''', (user["name"], ticket_id, f"Category: {category}, Priority: {priority}"))

    conn.commit()

    cursor.execute("SELECT * FROM complaints WHERE id = ?", (complaint_id,))
    new_complaint = dict(cursor.fetchone())
    conn.close()

    # Real-time WebSocket push to all connected managers
    await ws_manager.broadcast_to_managers({
        "type": "NEW_COMPLAINT",
        "complaint": new_complaint,
        "message": f"New {priority} Complaint from {user['name']} ({block} {flat}): {title}"
    })

    return JSONResponse({
        "success": True,
        "ticket_id": ticket_id,
        "complaint": new_complaint
    }, status_code=201)

async def update_status(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    complaint_id = request.path_params.get("id")
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    new_status = data.get("status", "").strip()
    note = data.get("note", "").strip() or f"Status changed to {new_status}"
    expected_resolution = data.get("expected_resolution")
    is_internal = 1 if data.get("is_internal") else 0

    valid_statuses = ["Submitted", "Acknowledged", "Assigned", "In Progress", "Waiting for Parts", "Resolved", "Closed"]
    if new_status not in valid_statuses:
        return JSONResponse({"error": f"Invalid status. Must be one of {valid_statuses}"}, status_code=400)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM complaints WHERE id = ? OR ticket_id = ?", (complaint_id, complaint_id))
    complaint = cursor.fetchone()

    if not complaint:
        conn.close()
        return JSONResponse({"error": "Complaint not found"}, status_code=404)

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

    # Insert timeline update
    cursor.execute('''
    INSERT INTO complaint_updates (complaint_id, updated_by_name, updated_by_role, status_from, status_to, note, is_internal)
    VALUES (?, ?, 'manager', ?, ?, ?, ?)
    ''', (complaint["id"], user["name"], old_status, new_status, note, is_internal))

    # Add notification for resident
    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('resident', ?, ?, ?, 'Complaint', ?)
    ''', (
        complaint["user_id"],
        f"Complaint {complaint['ticket_id']} Updated",
        f"Status changed to '{new_status}': {note}",
        f"/complaints/{complaint['ticket_id']}"
    ))

    # Audit log
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'UPDATE_STATUS', ?, ?)
    ''', (user["name"], complaint["ticket_id"], f"{old_status} -> {new_status}. Note: {note}"))

    conn.commit()

    cursor.execute("SELECT * FROM complaints WHERE id = ?", (complaint["id"],))
    updated_complaint = dict(cursor.fetchone())
    conn.close()

    # Real-time WebSocket push to resident
    await ws_manager.broadcast_to_user(complaint["user_id"], {
        "type": "COMPLAINT_STATUS_UPDATED",
        "ticket_id": complaint["ticket_id"],
        "status": new_status,
        "note": note,
        "complaint": updated_complaint
    })

    # Broadcast to managers too
    await ws_manager.broadcast_to_managers({
        "type": "COMPLAINT_STATUS_UPDATED",
        "ticket_id": complaint["ticket_id"],
        "status": new_status,
        "complaint": updated_complaint
    })

    return JSONResponse({
        "success": True,
        "complaint": updated_complaint
    })

async def assign_staff(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    complaint_id = request.path_params.get("id")
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    staff_id = data.get("staff_id")
    expected_resolution = data.get("expected_resolution")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM staff WHERE id = ?", (staff_id,))
    staff = cursor.fetchone()

    if not staff:
        conn.close()
        return JSONResponse({"error": "Staff member not found"}, status_code=404)

    cursor.execute("SELECT * FROM complaints WHERE id = ? OR ticket_id = ?", (complaint_id, complaint_id))
    complaint = cursor.fetchone()
    if not complaint:
        conn.close()
        return JSONResponse({"error": "Complaint not found"}, status_code=404)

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

    # Update staff task count
    cursor.execute("UPDATE staff SET active_tasks = active_tasks + 1 WHERE id = ?", (staff["id"],))

    # Add timeline note
    note = f"Assigned to {staff['name']} ({staff['trade']}). Phone: {staff['phone']}."
    cursor.execute('''
    INSERT INTO complaint_updates (complaint_id, updated_by_name, updated_by_role, status_from, status_to, note)
    VALUES (?, ?, 'manager', ?, ?, ?)
    ''', (complaint["id"], user["name"], old_status, new_status, note))

    # Add notification for resident
    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('resident', ?, ?, ?, 'Complaint', ?)
    ''', (
        complaint["user_id"],
        f"Staff Assigned: {staff['name']}",
        f"Your ticket {complaint['ticket_id']} has been assigned to {staff['name']} ({staff['trade']}).",
        f"/complaints/{complaint['ticket_id']}"
    ))

    # Audit log
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'ASSIGN_STAFF', ?, ?)
    ''', (user["name"], complaint["ticket_id"], f"Assigned to {staff['name']} ({staff['trade']})"))

    conn.commit()

    cursor.execute("SELECT * FROM complaints WHERE id = ?", (complaint["id"],))
    updated_complaint = dict(cursor.fetchone())
    conn.close()

    # Real-time WebSocket push to resident
    await ws_manager.broadcast_to_user(complaint["user_id"], {
        "type": "STAFF_ASSIGNED",
        "ticket_id": complaint["ticket_id"],
        "assigned_staff": staff["name"],
        "complaint": updated_complaint
    })

    return JSONResponse({"success": True, "complaint": updated_complaint})

async def submit_feedback(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

    complaint_id = request.path_params.get("id")
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    rating = int(data.get("rating", 5))
    comments = data.get("comments", "").strip()
    recurring = 1 if data.get("recurring_issue") else 0
    suggestions = data.get("suggestions", "").strip()

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM complaints WHERE id = ? OR ticket_id = ?", (complaint_id, complaint_id))
    complaint = cursor.fetchone()

    if not complaint:
        conn.close()
        return JSONResponse({"error": "Complaint not found"}, status_code=404)

    cursor.execute('''
    INSERT INTO feedback (complaint_id, user_id, resident_name, flat, category, rating, comments, recurring_issue, suggestions)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (complaint["id"], user["id"], user["name"], f"{complaint['block']} {complaint['flat_number']}", complaint["category"], rating, comments, recurring, suggestions))

    # If rating is submitted, mark ticket closed if it was resolved
    if complaint["status"] == "Resolved":
        cursor.execute("UPDATE complaints SET status = 'Closed', closed_at = CURRENT_TIMESTAMP WHERE id = ?", (complaint["id"],))
        cursor.execute('''
        INSERT INTO complaint_updates (complaint_id, updated_by_name, updated_by_role, status_from, status_to, note)
        VALUES (?, ?, 'resident', 'Resolved', 'Closed', ?)
        ''', (complaint["id"], user["name"], f"Resident submitted {rating}-star rating: '{comments}'."))

    # Update staff completed task count and rating
    if complaint["assigned_staff_id"]:
        cursor.execute('''
        UPDATE staff 
        SET completed_tasks = completed_tasks + 1,
            active_tasks = MAX(0, active_tasks - 1)
        WHERE id = ?
        ''', (complaint["assigned_staff_id"],))

    conn.commit()
    conn.close()

    return JSONResponse({"success": True, "message": "Feedback submitted successfully."})

