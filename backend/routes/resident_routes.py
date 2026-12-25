from starlette.responses import JSONResponse
from starlette.requests import Request
from database import get_db
from auth import get_user_from_token

async def get_residents(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    block = request.query_params.get("block", "")
    conn = get_db()
    cursor = conn.cursor()

    query = "SELECT id, name, email, phone, role, block, flat_number, house_no, approval_status, auth_provider, is_verified, is_active, created_at FROM users WHERE role = 'resident' AND COALESCE(is_active, 1) = 1 AND LOWER(TRIM(COALESCE(approval_status, 'approved'))) = 'approved'"
    args = []
    if block:
        query += " AND block = ?"
        args.append(block)

    query += " ORDER BY block ASC, flat_number ASC"
    cursor.execute(query, tuple(args))
    residents = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return JSONResponse({"residents": residents})

async def toggle_active(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    resident_id = request.path_params.get("id")
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, is_active FROM users WHERE id = ? AND role = 'resident'", (resident_id,))
    res = cursor.fetchone()

    if not res:
        conn.close()
        return JSONResponse({"error": "Resident not found"}, status_code=404)

    new_state = 0 if res["is_active"] else 1
    cursor.execute("UPDATE users SET is_active = ? WHERE id = ?", (new_state, resident_id))

    action_label = "DEACTIVATE_USER" if new_state == 0 else "ACTIVATE_USER"
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', ?, ?, ?)
    ''', (user["name"], action_label, res["name"], f"Account active state changed to {bool(new_state)}"))

    conn.commit()
    conn.close()

    return JSONResponse({"success": True, "is_active": new_state})

async def get_resident_history(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    resident_id = request.path_params.get("id")
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM complaints WHERE user_id = ? ORDER BY created_at DESC", (resident_id,))
    complaints = [dict(r) for r in cursor.fetchall()]

    cursor.execute("SELECT * FROM maintenance_invoices WHERE user_id = ? ORDER BY created_at DESC", (resident_id,))
    invoices = [dict(r) for r in cursor.fetchall()]

    conn.close()
    return JSONResponse({"complaints": complaints, "invoices": invoices})

