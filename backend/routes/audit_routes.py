from starlette.responses import JSONResponse
from starlette.requests import Request
from database import get_db
from auth import get_user_from_token

async def get_audit_logs(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 100")
    logs = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return JSONResponse({"logs": logs})

async def get_notifications(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    role = user["role"] if user else "anonymous"
    user_id = user["id"] if user else None

    conn = get_db()
    cursor = conn.cursor()

    if role == "manager":
        cursor.execute('''
        SELECT * FROM notifications 
        WHERE recipient_role IN ('manager', 'all') 
        ORDER BY created_at DESC LIMIT 30
        ''')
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

    return JSONResponse({"notifications": notifications})

async def mark_notification_read(request: Request):
    notif_id = request.path_params.get("id")
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE notifications SET is_read = 1 WHERE id = ?", (notif_id,))
    conn.commit()
    conn.close()

    return JSONResponse({"success": True})

