from starlette.responses import JSONResponse
from starlette.requests import Request
from database import get_db
from auth import get_user_from_token

async def get_staff(request: Request):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM staff ORDER BY trade ASC, name ASC")
    staff_list = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return JSONResponse({"staff": staff_list})

async def add_staff(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    name = data.get("name", "").strip()
    trade = data.get("trade", "").strip()
    phone = data.get("phone", "").strip()
    shift = data.get("shift", "Day (8 AM - 6 PM)").strip()

    if not (name and trade and phone):
        return JSONResponse({"error": "Name, trade, and phone are required"}, status_code=400)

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

    return JSONResponse({"success": True, "staff": new_staff}, status_code=201)

async def update_staff(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    staff_id = request.path_params.get("id")
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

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

    return JSONResponse({"success": True, "staff": updated})

