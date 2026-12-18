from starlette.responses import JSONResponse
from starlette.requests import Request
from database import get_db
from auth import get_user_from_token
from websocket_manager import manager as ws_manager

async def get_notices(request: Request):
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
    rows = cursor.fetchall()
    notices = [dict(r) for r in rows]
    conn.close()
    return JSONResponse({"notices": notices})

async def create_notice(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    title = data.get("title", "").strip()
    category = data.get("category", "General").strip()
    content = data.get("content", "").strip()
    priority = data.get("priority", "Normal").strip()
    target_audience = data.get("target_audience", "All Residents").strip()
    expires_at = data.get("expires_at")
    attachment_url = data.get("attachment_url")

    if not (title and content):
        return JSONResponse({"error": "Title and content are required"}, status_code=400)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    INSERT INTO notices (title, category, content, priority, target_audience, attachment_url, posted_by, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (title, category, content, priority, target_audience, attachment_url, user["name"], expires_at))
    notice_id = cursor.lastrowid

    # Create general notification
    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('resident', NULL, ?, ?, 'Notice', ?)
    ''', (f"Notice: {title[:40]}", content[:80] + "...", f"/notices/{notice_id}"))

    # Audit log
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'PUBLISH_NOTICE', ?, ?)
    ''', (user["name"], title, f"Category: {category}, Priority: {priority}"))

    conn.commit()
    cursor.execute("SELECT * FROM notices WHERE id = ?", (notice_id,))
    notice = dict(cursor.fetchone())
    conn.close()

    # Real-time WebSocket broadcast to all residents
    await ws_manager.broadcast_all({
        "type": "NEW_NOTICE",
        "notice": notice,
        "message": f"New Notice: {title}"
    })

    return JSONResponse({"success": True, "notice": notice}, status_code=201)

async def delete_notice(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    notice_id = request.path_params.get("id")
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM notices WHERE id = ?", (notice_id,))
    conn.commit()
    conn.close()

    return JSONResponse({"success": True, "message": "Notice deleted."})

