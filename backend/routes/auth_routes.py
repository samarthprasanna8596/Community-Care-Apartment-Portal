import os
import sys
import ssl
import email
import imaplib
from email.header import decode_header
from starlette.responses import JSONResponse
from starlette.requests import Request

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

try:
    from dotenv import load_dotenv
    _ROOT_DIR = os.path.dirname(_BACKEND_DIR)
    load_dotenv(os.path.join(_ROOT_DIR, ".env"))
except ImportError:
    pass

from database import get_db
from auth import (
    hash_password, verify_password, create_access_token, get_user_from_token,
    process_send_otp, process_verify_otp, process_reset_password,
    generate_otp_code, hash_otp, get_otp_expiry,
    send_otp_email, get_smtp_config,
    parse_google_form_email_body, sync_google_sheet_csv,
    _upsert_form_resident, convert_google_sheet_url_to_csv,
    process_google_form_register
)

_PROCESSED_IMAP_UIDS = set()


def _decode_mime_header(value: str) -> str:
    if not value:
        return ""
    parts = []
    for chunk, charset in decode_header(value):
        if isinstance(chunk, bytes):
            parts.append(chunk.decode(charset or "utf-8", errors="replace"))
        else:
            parts.append(chunk)
    return "".join(parts)


def _extract_email_bodies(msg) -> tuple[str, str]:
    """Return (plain_text, html_text) extracted from an email.message.Message."""
    plain_parts = []
    html_parts = []

    if msg.is_multipart():
        for part in msg.walk():
            content_disposition = str(part.get("Content-Disposition", "")).lower()
            if "attachment" in content_disposition:
                continue
            ctype = part.get_content_type()
            if ctype not in ("text/plain", "text/html"):
                continue
            payload = part.get_payload(decode=True)
            if payload is None:
                continue
            charset = part.get_content_charset() or "utf-8"
            decoded = payload.decode(charset, errors="replace")
            if ctype == "text/plain":
                plain_parts.append(decoded)
            else:
                html_parts.append(decoded)
    else:
        payload = msg.get_payload(decode=True)
        if payload is not None:
            charset = msg.get_content_charset() or "utf-8"
            decoded = payload.decode(charset, errors="replace")
            if msg.get_content_type() == "text/html":
                html_parts.append(decoded)
            else:
                plain_parts.append(decoded)

    return "\n".join(plain_parts), "\n".join(html_parts)


def sync_google_form_residents():
    """Sync new residents from Gmail IMAP (samarthp906@gmail.com) and optional Google Sheet CSV."""
    smtp_email, smtp_password, _, _ = get_smtp_config()
    imap_synced = 0
    imap_skipped = 0
    imap_checked = 0
    imap_error = None

    if not smtp_password or smtp_password in ("YOUR_16_CHAR_APP_PASSWORD", "1234567890123456"):
        print("[IMAP FormSync WARN] SMTP_APP_PASSWORD is not configured; skipping Gmail IMAP sync.", flush=True)
    else:
        mail = None
        conn = None
        try:
            ssl_context = ssl.create_default_context()
            mail = imaplib.IMAP4_SSL("imap.gmail.com", 993, ssl_context=ssl_context, timeout=12)
            mail.login(smtp_email, smtp_password)

            conn = get_db()
            cursor = conn.cursor()

            search_queries = [
                '(FROM "forms-receipts-noreply@google.com")',
                '(SUBJECT "Shivaganga")',
                '(SUBJECT "response")',
            ]

            for mailbox in ("INBOX", '"[Gmail]/All Mail"'):
                status, _ = mail.select(mailbox, readonly=True)
                if status != "OK":
                    continue

                candidate_uids = []
                seen_in_box = set()
                for query in search_queries:
                    try:
                        sr_status, sr_data = mail.uid("search", None, query)
                        if sr_status == "OK" and sr_data and sr_data[0]:
                            for uid_bytes in sr_data[0].split():
                                uid_str = uid_bytes.decode("ascii", errors="ignore")
                                if uid_str and uid_str not in seen_in_box:
                                    seen_in_box.add(uid_str)
                                    candidate_uids.append(uid_str)
                    except Exception as query_err:
                        print(f"[IMAP Search WARN] ({mailbox} {query}) {repr(query_err)}", flush=True)

                # Process most recent 50 matching messages per mailbox
                for uid_str in candidate_uids[-50:]:
                    cache_key = (mailbox, uid_str)
                    if cache_key in _PROCESSED_IMAP_UIDS:
                        continue

                    try:
                        f_status, msg_data = mail.uid("fetch", uid_str, "(BODY.PEEK[])")
                        if f_status != "OK" or not msg_data:
                            continue

                        raw_bytes = None
                        for item in msg_data:
                            if isinstance(item, tuple) and len(item) >= 2 and isinstance(item[1], (bytes, bytearray)):
                                raw_bytes = item[1]
                                break
                        if not raw_bytes:
                            continue

                        msg = email.message_from_bytes(raw_bytes)
                        subject = _decode_mime_header(msg.get("Subject", ""))
                        subject_lower = subject.lower()

                        # Ignore our own outgoing OTP / verification emails
                        if "verification code" in subject_lower or "one-time password" in subject_lower:
                            _PROCESSED_IMAP_UIDS.add(cache_key)
                            continue

                        imap_checked += 1
                        plain_text, html_text = _extract_email_bodies(msg)
                        records = parse_google_form_email_body(plain_text, html_text)

                        for rec in records:
                            inserted = _upsert_form_resident(
                                cursor,
                                rec["name"],
                                rec["house_no"],
                                rec["email"],
                                rec["phone"],
                            )
                            if inserted:
                                imap_synced += 1
                            else:
                                imap_skipped += 1

                        _PROCESSED_IMAP_UIDS.add(cache_key)
                    except Exception as msg_err:
                        print(f"[IMAP Parse WARN] ({mailbox} UID {uid_str}) {repr(msg_err)}", flush=True)

            conn.commit()
            if imap_synced > 0:
                print(f"[IMAP FormSync] Imported {imap_synced} new resident(s) from {smtp_email} inbox.", flush=True)
        except Exception as exc:
            imap_error = repr(exc)
            print(f"[IMAP FormSync ERROR] {imap_error}", flush=True)
            if conn is not None:
                try:
                    conn.rollback()
                except Exception:
                    pass
        finally:
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass
            if mail is not None:
                try:
                    mail.logout()
                except Exception:
                    pass

    csv_result = sync_google_sheet_csv()
    total_synced = imap_synced + int(csv_result.get("synced", 0))
    total_skipped = imap_skipped + int(csv_result.get("skipped", 0))

    return {
        "success": imap_error is None or bool(csv_result.get("success")),
        "synced": total_synced,
        "skipped": total_skipped,
        "imap_synced": imap_synced,
        "imap_checked": imap_checked,
        "imap_error": imap_error,
        "csv_synced": int(csv_result.get("synced", 0)),
        "message": f"Synced {total_synced} new resident(s)",
    }

async def register(request: Request):
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    phone = data.get("phone", "").strip()
    password = data.get("password", "")
    block = data.get("block", "").strip()
    flat_number = data.get("flat_number", "").strip()

    if not (name and email and phone and password and block and flat_number):
        return JSONResponse({"error": "All fields are required"}, status_code=400)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM users WHERE email = ?", (email,))
    if cursor.fetchone():
        conn.close()
        return JSONResponse({"error": "Email is already registered"}, status_code=400)

    pwd_hash = hash_password(password)
    cursor.execute('''
    INSERT INTO users (name, email, phone, password_hash, role, block, flat_number, is_verified, is_active)
    VALUES (?, ?, ?, ?, 'resident', ?, ?, 1, 1)
    ''', (name, email, phone, pwd_hash, block, flat_number))
    user_id = cursor.lastrowid

    # Create welcome notification
    cursor.execute('''
    INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
    VALUES ('resident', ?, 'Welcome to Shivaganga Silverline', 'Your resident profile has been successfully set up.', 'Account', '/profile')
    ''', (user_id,))

    # Audit log
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'resident', 'REGISTER', ?, 'New resident registered successfully.')
    ''', (name, f"{block} - {flat_number}"))

    conn.commit()

    token = create_access_token({"sub": user_id, "email": email, "role": "resident", "name": name, "block": block, "flat": flat_number})
    conn.close()

    return JSONResponse({
        "success": True,
        "token": token,
        "user": {
            "id": user_id,
            "name": name,
            "email": email,
            "phone": phone,
            "role": "resident",
            "block": block,
            "flat_number": flat_number
        }
    })

async def login(request: Request):
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")
    role_requested = data.get("role", "resident")

    if not (email and password):
        return JSONResponse({"error": "Email and password are required"}, status_code=400)

    sync_google_form_residents()

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, email, phone, password_hash, role, block, flat_number, house_no, is_active, is_verified FROM users WHERE email = ?", (email,))
    user = cursor.fetchone()

    if not user or not verify_password(password, user["password_hash"]):
        conn.close()
        return JSONResponse({"error": "Invalid email or password"}, status_code=401)

    if not user["is_active"]:
        conn.close()
        return JSONResponse({"error": "Account is deactivated. Please contact management."}, status_code=403)

    if role_requested == "manager" and user["role"] != "manager":
        conn.close()
        return JSONResponse({"error": "Access denied. Manager credentials required."}, status_code=403)

    token = create_access_token({
        "sub": user["id"],
        "email": user["email"],
        "role": user["role"],
        "name": user["name"],
        "block": user["block"],
        "flat": user["flat_number"]
    })

    conn.close()
    return JSONResponse({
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

async def sync_form(request: Request):
    result = sync_google_form_residents()
    return JSONResponse(result, status_code=200)

async def google_form_register(request: Request):
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)
    secret = request.headers.get("X-Form-Secret", "")
    payload, status = process_google_form_register(data, secret)
    return JSONResponse(payload, status_code=status)

async def send_otp(request: Request):
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)
    payload, status = process_send_otp(data.get("email", ""), data.get("purpose", "reset_password"))
    return JSONResponse(payload, status_code=status)

async def verify_otp(request: Request):
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)
    payload, status = process_verify_otp(data.get("email", ""), data.get("otp", ""))
    return JSONResponse(payload, status_code=status)

async def forgot_password(request: Request):
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    email = data.get("email", "").strip().lower()
    if not email:
        return JSONResponse({"error": "Email is required"}, status_code=400)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name FROM users WHERE email = ?", (email,))
    user = cursor.fetchone()
    if not user:
        conn.close()
        return JSONResponse({"error": "No account found with this email"}, status_code=404)

    otp = generate_otp_code()
    otp_hash = hash_otp(otp)
    expires_at = get_otp_expiry()

    cursor.execute(
        "UPDATE users SET otp_code = ?, otp_expires_at = ?, otp_attempts = 0 WHERE id = ?",
        (otp_hash, expires_at, user["id"]),
    )
    conn.commit()
    conn.close()

    return JSONResponse({
        "success": True,
        "message": f"Verification code sent to {email}.",
        "demo_otp": otp
    })

async def reset_password(request: Request):
    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    payload, status = process_reset_password(
        data.get("email", ""),
        data.get("otp", ""),
        data.get("new_password", ""),
    )
    return JSONResponse(payload, status_code=status)

async def get_me(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)
    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)
    return JSONResponse({"user": user})

