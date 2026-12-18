import os
import re
import ssl
import json
import jwt
import urllib.request
import urllib.parse
from datetime import datetime, timedelta, timezone
from werkzeug.security import generate_password_hash, check_password_hash
from database import get_db

try:
    from dotenv import load_dotenv
    _ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    load_dotenv(os.path.join(_ROOT_DIR, ".env"))
except ImportError:
    pass

SECRET_KEY = os.environ.get("JWT_SECRET", "shivaganga_silverline_secret_key_2026_raghuvanahalli")
ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    """Hash a plaintext password using Werkzeug's salted password hash."""
    return generate_password_hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a stored password hash."""
    if not plain_password or not hashed_password:
        return False
    return check_password_hash(hashed_password, plain_password)


def create_access_token(data: dict, expires_delta: timedelta = None) -> str:
    """Create a signed JWT token for an authenticated resident or manager."""
    to_encode = data.copy()
    if "sub" in to_encode:
        to_encode["sub"] = str(to_encode["sub"])
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(days=7))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT token, returning its payload or None."""
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except Exception:
        return None


def _serialize_user(row) -> dict:
    """Convert a sqlite3.Row user record into a safe public user dictionary."""
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "phone": row["phone"],
        "role": row["role"],
        "block": row["block"],
        "flat_number": row["flat_number"],
        "house_no": row["house_no"] or row["flat_number"],
        "approval_status": row["approval_status"],
        "auth_provider": row["auth_provider"],
    }


def get_user_from_token(token: str):
    """Fetch the active, approved user associated with a Bearer JWT token."""
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        return None
    try:
        user_id = int(payload["sub"])
    except (ValueError, TypeError):
        return None

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT id, name, email, phone, role, block, flat_number, house_no,
               approval_status, auth_provider, is_verified, is_active
        FROM users WHERE id = ?
        """,
        (user_id,),
    )
    row = cursor.fetchone()
    conn.close()
    if not row or not row["is_active"]:
        return None
    if row["role"] == "resident" and (row["approval_status"] or "approved") != "approved":
        return None
    return dict(row)


def _infer_block_from_house_no(house_no: str) -> str:
    """Infer apartment block label (e.g. 'Block A') from house/flat number when possible."""
    val = (house_no or "").strip()
    if not val:
        return ""
    block_match = re.search(r"\bblock\s+([a-zA-Z0-9]+)\b", val, re.IGNORECASE)
    if block_match:
        return f"Block {block_match.group(1).upper()}"
    prefix_match = re.match(r"^([A-Da-d])(?:[-\s]?\d+)", val)
    if prefix_match:
        return f"Block {prefix_match.group(1).upper()}"
    return ""


def _issue_user_session(user_row) -> dict:
    """Build a standard login response payload with JWT token and user metadata."""
    token = create_access_token({
        "sub": user_row["id"],
        "email": user_row["email"],
        "role": user_row["role"],
        "name": user_row["name"],
        "block": user_row["block"],
        "flat": user_row["flat_number"] or user_row["house_no"],
    })
    return {
        "success": True,
        "status": "authenticated",
        "token": token,
        "user": _serialize_user(user_row),
    }


def authenticate_manager(email: str, password: str):
    """Authenticate an estate manager account with email and password."""
    clean_email = (email or "").strip().lower()
    if not clean_email or not password:
        return {"success": False, "error": "Email and password are required."}, 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT id, name, email, phone, password_hash, role, block, flat_number, house_no,
               approval_status, auth_provider, is_active
        FROM users WHERE email = ?
        """,
        (clean_email,),
    )
    user = cursor.fetchone()
    conn.close()

    if not user or user["role"] != "manager" or not verify_password(password, user["password_hash"]):
        return {"success": False, "error": "Invalid manager email or password."}, 401

    if not user["is_active"]:
        return {"success": False, "error": "Manager account is deactivated."}, 403

    return _issue_user_session(user), 200


def request_resident_access(
    name: str,
    house_no: str,
    email: str,
    phone: str,
    auth_provider: str = "email",
):
    """Handle first-time resident signup/access request (Email or Google) with manager approval."""
    clean_email = (email or "").strip().lower()
    clean_name = (name or "").strip()
    clean_house = (house_no or "").strip()
    clean_phone = (phone or "").strip()
    provider = "google" if (auth_provider or "").strip().lower() == "google" else "email"

    if not clean_email or "@" not in clean_email or "." not in clean_email.split("@")[-1]:
        return {"success": False, "error": "Please enter a valid email address."}, 400

    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            SELECT id, name, email, phone, password_hash, role, block, flat_number, house_no,
                   approval_status, auth_provider
            FROM users WHERE email = ?
            """,
            (clean_email,),
        )
        existing = cursor.fetchone()

        if existing:
            if existing["role"] == "manager":
                return {
                    "success": False,
                    "error": "This email belongs to a manager account. Please use Manager Portal.",
                }, 400

            status = (existing["approval_status"] or "approved").strip().lower()
            if status == "pending":
                return {
                    "success": True,
                    "status": "pending",
                    "message": "Your request is still awaiting manager approval.",
                }, 200
            if status == "rejected":
                return {
                    "success": False,
                    "status": "rejected",
                    "error": "Your access request was declined by the manager.",
                    "message": "Your access request was declined by the manager.",
                }, 403
            if status == "approved" and not (existing["password_hash"] or "").strip():
                return {
                    "success": True,
                    "status": "needs_password",
                    "email": clean_email,
                    "message": "Your email is approved! Please create your password to log in.",
                }, 200
            return {
                "success": True,
                "status": "ready_to_login",
                "email": clean_email,
                "message": "Account already active. Please log in with your password.",
            }, 200

        if not clean_name:
            return {"success": False, "error": "Full name is required."}, 400
        if provider == "email" and (not clean_house or not clean_phone):
            return {"success": False, "error": "Name, House No, Email, and Phone No are required."}, 400

        inferred_block = _infer_block_from_house_no(clean_house)
        cursor.execute(
            """
            INSERT INTO users (
                name, email, phone, password_hash, role,
                block, flat_number, house_no, approval_status, auth_provider,
                is_verified, is_active
            ) VALUES (?, ?, ?, NULL, 'resident', ?, ?, ?, 'pending', ?, 1, 1)
            """,
            (
                clean_name,
                clean_email,
                clean_phone,
                inferred_block,
                clean_house,
                clean_house,
                provider,
            ),
        )

        unit_label = clean_house or "Unit Pending"
        cursor.execute(
            """
            INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
            VALUES ('manager', NULL, ?, ?, 'Account', '/residents')
            """,
            (
                f"New Resident Access Request: {clean_name}",
                f"{clean_name} ({unit_label}, {clean_email}) signed up via {provider.title()} and is awaiting approval.",
            ),
        )
        cursor.execute(
            """
            INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
            VALUES (?, 'resident', 'REQUEST_ACCESS', ?, ?)
            """,
            (clean_name, clean_email, f"House: {unit_label}, Provider: {provider}"),
        )
        conn.commit()
        return {
            "success": True,
            "status": "pending",
            "message": "Request sent! Please wait for manager approval before creating your password.",
        }, 201
    finally:
        conn.close()


def verify_google_id_token(id_token: str):
    """Verify a Google Identity Services ID token server-side against GOOGLE_CLIENT_ID."""
    google_client_id = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
    if not google_client_id:
        return None, (
            {
                "success": False,
                "code": "GOOGLE_NOT_CONFIGURED",
                "error": "Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID in .env to enable Google signup, or use the email request form.",
            },
            503,
        )

    token = (id_token or "").strip()
    if not token:
        return None, ({"success": False, "error": "Missing Google credential token."}, 400)

    url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": token})
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "CommunityCare-GoogleAuth/1.0"})
        with urllib.request.urlopen(req, context=ssl.create_default_context(), timeout=10) as resp:
            info = json.loads(resp.read().decode("utf-8"))
    except Exception as exc:
        return None, ({"success": False, "error": f"Failed to verify Google credential: {str(exc)}"}, 401)

    if info.get("aud") != google_client_id:
        return None, ({"success": False, "error": "Google token audience mismatch."}, 401)
    if info.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        return None, ({"success": False, "error": "Invalid Google token issuer."}, 401)
    if str(info.get("email_verified", "")).lower() != "true":
        return None, ({"success": False, "error": "Google account email is not verified."}, 401)

    try:
        exp_ts = int(info.get("exp", 0))
    except (TypeError, ValueError):
        exp_ts = 0
    if exp_ts and datetime.now(timezone.utc).timestamp() >= exp_ts:
        return None, ({"success": False, "error": "Google Sign-In token has expired. Please try again."}, 401)

    email = (info.get("email") or "").strip().lower()
    name = (info.get("name") or email.split("@")[0]).strip()
    if not email:
        return None, ({"success": False, "error": "Google profile did not include an email address."}, 400)

    return {"name": name, "email": email}, None


def set_resident_password(email: str, password: str):
    """Set initial password for an approved resident whose password_hash is still empty."""
    clean_email = (email or "").strip().lower()
    pwd = password or ""

    if not clean_email:
        return {"success": False, "error": "Email address is required."}, 400
    if len(pwd) < 4:
        return {"success": False, "error": "Password must be at least 4 characters long."}, 400

    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            SELECT id, name, email, phone, password_hash, role, block, flat_number, house_no,
                   approval_status, auth_provider, is_active
            FROM users WHERE email = ? AND role = 'resident'
            """,
            (clean_email,),
        )
        user = cursor.fetchone()
        if not user:
            return {"success": False, "error": "No resident account found with this email."}, 404

        status = (user["approval_status"] or "approved").strip().lower()
        if status == "pending":
            return {"success": False, "status": "pending", "error": "Your account is waiting for manager approval."}, 403
        if status == "rejected":
            return {"success": False, "status": "rejected", "error": "Your access request was declined by the manager."}, 403

        if (user["password_hash"] or "").strip():
            return {
                "success": False,
                "status": "ready_to_login",
                "error": "Password is already set for this account. Please log in.",
            }, 400

        pwd_hash = hash_password(pwd)
        cursor.execute(
            "UPDATE users SET password_hash = ?, is_verified = 1, is_active = 1 WHERE id = ?",
            (pwd_hash, user["id"]),
        )
        cursor.execute(
            """
            INSERT INTO notifications (recipient_role, recipient_user_id, title, message, category, link)
            VALUES ('resident', ?, 'Welcome to Shivaganga Silverline', 'Your password is set and your resident portal is ready.', 'Account', '/profile')
            """,
            (user["id"],),
        )
        conn.commit()

        cursor.execute(
            """
            SELECT id, name, email, phone, role, block, flat_number, house_no,
                   approval_status, auth_provider, is_active
            FROM users WHERE id = ?
            """,
            (user["id"],),
        )
        updated_user = cursor.fetchone()
        session_payload = _issue_user_session(updated_user)
        session_payload["message"] = "Password created successfully! Welcome to Shivaganga Silverline."
        return session_payload, 200
    finally:
        conn.close()


def authenticate_resident(email: str, password: str):
    """Authenticate a resident account, handling pending/rejected/needs_password states cleanly."""
    clean_email = (email or "").strip().lower()
    pwd = password or ""

    if not clean_email:
        return {"success": False, "error": "Email address is required."}, 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT id, name, email, phone, password_hash, role, block, flat_number, house_no,
               approval_status, auth_provider, is_active
        FROM users WHERE email = ? AND role = 'resident'
        """,
        (clean_email,),
    )
    user = cursor.fetchone()
    conn.close()

    if not user:
        return {"success": False, "error": "Invalid email or password."}, 401

    status = (user["approval_status"] or "approved").strip().lower()
    if status == "pending":
        return {
            "success": False,
            "status": "pending",
            "error": "Your account is waiting for manager approval.",
            "message": "Your account is waiting for manager approval.",
        }, 403
    if status == "rejected":
        return {
            "success": False,
            "status": "rejected",
            "error": "Your access request was declined by the manager.",
            "message": "Your access request was declined by the manager.",
        }, 403

    if status == "approved" and not (user["password_hash"] or "").strip():
        return {
            "success": False,
            "status": "needs_password",
            "email": user["email"],
            "message": "Your account is approved! Please create your password first.",
        }, 200

    if not pwd:
        return {"success": False, "error": "Password is required."}, 400

    if not verify_password(pwd, user["password_hash"]):
        return {"success": False, "error": "Invalid email or password."}, 401

    if not user["is_active"]:
        return {"success": False, "error": "Account is deactivated. Please contact management."}, 403

    return _issue_user_session(user), 200


def list_pending_resident_requests():
    """Return all resident access requests currently awaiting manager approval."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT id, name, house_no, flat_number, block, email, phone,
               auth_provider, approval_status, created_at
        FROM users
        WHERE role = 'resident' AND approval_status = 'pending'
        ORDER BY created_at DESC, id DESC
        """
    )
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows


def set_resident_approval_status(resident_id: int, new_status: str, manager_name: str = "Manager"):
    """Approve or reject a resident access request."""
    if new_status not in ("approved", "rejected"):
        return {"success": False, "error": "Invalid approval status."}, 400

    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT id, name, email, house_no, approval_status FROM users WHERE id = ? AND role = 'resident'",
            (resident_id,),
        )
        resident = cursor.fetchone()
        if not resident:
            return {"success": False, "error": "Resident request not found."}, 404

        cursor.execute(
            "UPDATE users SET approval_status = ?, is_active = ? WHERE id = ?",
            (new_status, 1 if new_status == "approved" else 0, resident_id),
        )
        action_label = "APPROVE_RESIDENT" if new_status == "approved" else "REJECT_RESIDENT"
        cursor.execute(
            """
            INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
            VALUES (?, 'manager', ?, ?, ?)
            """,
            (
                manager_name,
                action_label,
                resident["email"],
                f"{new_status.title()} access for {resident['name']} ({resident['house_no'] or 'Unit'})",
            ),
        )
        conn.commit()
        return {
            "success": True,
            "approval_status": new_status,
            "message": f"Resident {resident['name']} has been {new_status}.",
        }, 200
    finally:
        conn.close()
