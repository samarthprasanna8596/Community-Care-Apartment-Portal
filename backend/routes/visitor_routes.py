import random
from datetime import datetime
from starlette.responses import JSONResponse
from starlette.requests import Request
from database import get_db
from auth import get_user_from_token

async def get_visitors(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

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

    return JSONResponse({"visitors": visitors})

async def create_visitor_pass(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    visitor_name = data.get("visitor_name", "").strip()
    phone = data.get("phone", "").strip()
    purpose = data.get("purpose", "Guest").strip()
    vehicle_no = data.get("vehicle_no", "").strip()
    block = data.get("block", user.get("block", "Block A")).strip()
    flat = data.get("flat_number", user.get("flat_number", "A-101")).strip()

    if not (visitor_name and phone):
        return JSONResponse({"error": "Visitor name and phone are required"}, status_code=400)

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

    return JSONResponse({"success": True, "pass_code": pass_code, "visitor": new_visitor})

async def mark_visitor_exit(request: Request):
    visitor_id = request.path_params.get("id")
    exit_time = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE visitors SET status = 'Exited', exit_time = ? WHERE id = ?", (exit_time, visitor_id))
    conn.commit()
    conn.close()

    return JSONResponse({"success": True, "message": "Visitor departure recorded."})

