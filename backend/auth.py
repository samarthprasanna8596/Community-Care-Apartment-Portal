import jwt
import os
import re
import io
import csv
import ssl
import html
import secrets
import smtplib
import urllib.request
import urllib.parse
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from datetime import datetime, timedelta, timezone
from werkzeug.security import generate_password_hash, check_password_hash
from database import get_db

try:
    from dotenv import load_dotenv
    _ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    load_dotenv(os.path.join(_ROOT_DIR, ".env"))
except ImportError:
    pass

SECRET_KEY = os.environ.get('JWT_SECRET', 'shivaganga_silverline_secret_key_2026_raghuvanahalli')
ALGORITHM = 'HS256'
MAX_OTP_ATTEMPTS = 5
OTP_EXPIRY_MINUTES = 10


class EmailDeliveryError(Exception):
    """Raised when SMTP configuration or email delivery fails."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def hash_password(password: str) -> str:
    return generate_password_hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return check_password_hash(hashed_password, plain_password)


def generate_otp_code() -> str:
    """Generate a cryptographically secure 6-digit numeric OTP."""
    return str(secrets.randbelow(900000) + 100000)


def get_otp_expiry(minutes: int = OTP_EXPIRY_MINUTES) -> str:
    """Return an ISO 8601 UTC timestamp for OTP expiration."""
    return (datetime.now(timezone.utc) + timedelta(minutes=minutes)).isoformat()


def hash_otp(otp_code: str) -> str:
    """Hash a 6-digit OTP code using Werkzeug's password hashing."""
    return generate_password_hash(otp_code)


def verify_otp_code(plain_otp: str, stored_otp: str) -> bool:
    """Verify an incoming OTP against the stored hash (with legacy plain fallback)."""
    if not plain_otp or not stored_otp:
        return False
    if ":" in stored_otp and (stored_otp.startswith("scrypt:") or stored_otp.startswith("pbkdf2:")):
        return check_password_hash(stored_otp, plain_otp)
    return secrets.compare_digest(stored_otp, plain_otp)


def is_otp_expired(expires_at_str: str) -> bool:
    """Check whether an ISO 8601 UTC (or legacy SQLite) expiry timestamp is in the past."""
    if not expires_at_str:
        return True
    try:
        normalized = expires_at_str.replace("Z", "+00:00")
        exp_dt = datetime.fromisoformat(normalized)
        if exp_dt.tzinfo is None:
            exp_dt = exp_dt.replace(tzinfo=timezone.utc)
        return datetime.now(timezone.utc) >= exp_dt
    except ValueError:
        try:
            exp_dt = datetime.strptime(expires_at_str.split(".")[0], "%Y-%m-%d %H:%M:%S")
            return datetime.now() >= exp_dt
        except ValueError:
            return True


DEFAULT_HOST_EMAIL = "samarthp906@gmail.com"
DEFAULT_SENDER_NAME = "Community Care - Shivaganga Silverline"


def normalize_gmail_address(raw_email: str, default: str = DEFAULT_HOST_EMAIL) -> str:
    """Normalize host Gmail address, auto-fixing @gmsil.com typos and placeholders."""
    cleaned = (raw_email or "").strip().lower()
    if not cleaned or cleaned == "your-gmail@gmail.com":
        return default
    cleaned = re.sub(r"@gmsil\.com$", "@gmail.com", cleaned, flags=re.IGNORECASE)
    return cleaned or default


def get_smtp_config():
    """Return validated (smtp_email, smtp_password, smtp_host, sender_name) from .env."""
    smtp_email = normalize_gmail_address(os.environ.get("SMTP_EMAIL", ""), DEFAULT_HOST_EMAIL)
    smtp_password = "".join(os.environ.get("SMTP_APP_PASSWORD", "").split())
    smtp_host = os.environ.get("SMTP_HOST", "smtp.gmail.com").strip() or "smtp.gmail.com"
    sender_name = os.environ.get("SENDER_NAME", DEFAULT_SENDER_NAME).strip() or DEFAULT_SENDER_NAME
    return smtp_email, smtp_password, smtp_host, sender_name


def send_otp_email(to_email: str, otp_code: str, purpose: str = "reset_password") -> None:
    """Send a branded HTML + plain-text OTP email via Gmail SMTP (587 STARTTLS -> 465 SSL fallback)."""
    smtp_email, smtp_password, smtp_host, sender_name = get_smtp_config()

    if not smtp_password or smtp_password in ("YOUR_16_CHAR_APP_PASSWORD", "1234567890123456"):
        err = EmailDeliveryError(
            "Gmail App Password is not configured. Please set a valid 16-character SMTP_APP_PASSWORD in .env.",
            status_code=503,
        )
        print(f"[SMTP ERROR Config] {repr(err)}", flush=True)
        raise err

    is_reset = purpose == "reset_password"
    subject_label = "Password Reset Verification Code" if is_reset else "Email Verification Code"
    action_desc = (
        "You requested to reset your password for your Community Care account."
        if is_reset
        else "Please use the code below to verify your email address on Community Care."
    )

    subject = f"{subject_label} - Community Care (Shivaganga Silverline Apartments)"

    plain_text = (
        f"Community Care - Shivaganga Silverline Apartments\n"
        f"{subject_label}\n\n"
        f"{action_desc}\n\n"
        f"Your 6-digit OTP code is: {otp_code}\n\n"
        f"This code expires in {OTP_EXPIRY_MINUTES} minutes. "
        f"If you did not request this, please ignore this email.\n"
    )

    html_body = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>{subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#FDF8F5;font-family:'Segoe UI',Arial,sans-serif;color:#1F2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:520px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E8DFD8;box-shadow:0 8px 24px rgba(44,24,16,0.08);">
          <tr>
            <td style="background:linear-gradient(135deg,#2C1810,#3D2419);padding:24px;text-align:center;border-bottom:3px solid #D4AF37;">
              <div style="display:inline-block;padding:8px 14px;border-radius:10px;border:1px solid #D4AF37;background:rgba(255,255,255,0.08);color:#D4AF37;font-weight:800;font-size:16px;letter-spacing:1px;">
                SSL
              </div>
              <h1 style="margin:12px 0 4px;font-size:20px;color:#FFFFFF;font-weight:800;">
                Community Care
              </h1>
              <p style="margin:0;font-size:12px;color:#FCE08B;letter-spacing:0.5px;">
                Shivaganga Silverline Apartments, Bengaluru
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 24px;">
              <h2 style="margin:0 0 10px;font-size:18px;color:#2C1810;font-weight:700;">
                {subject_label}
              </h2>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4B5563;">
                {action_desc}
              </p>
              <div style="background-color:#FAF2EC;border:2px dashed #D4AF37;border-radius:12px;padding:18px;text-align:center;margin:0 0 20px;">
                <p style="margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#8C6D58;">
                  Your 6-Digit One-Time Password
                </p>
                <div style="font-size:32px;font-weight:900;letter-spacing:8px;color:#2C1810;font-family:monospace;">
                  {otp_code}
                </div>
              </div>
              <p style="margin:0 0 8px;font-size:13px;color:#374151;">
                <strong>Valid for {OTP_EXPIRY_MINUTES} minutes.</strong> Do not share this code with anyone.
              </p>
              <p style="margin:0;font-size:12px;color:#6B7280;">
                If you did not initiate this request, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#FAF2EC;padding:14px 24px;text-align:center;border-top:1px solid #E8DFD8;font-size:11px;color:#8C6D58;">
              Shivaganga Silverline Apartments &bull; 3rd Cross Rd, Opp KSIT College, Raghuvanahalli, Bengaluru &ndash; 560062
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{sender_name} <{smtp_email}>"
    msg["To"] = to_email
    msg.attach(MIMEText(plain_text, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    ssl_context = ssl.create_default_context()

    # 1. Try STARTTLS on port 587 first (most reliable across firewalls/ISPs)
    try:
        with smtplib.SMTP(smtp_host, 587, timeout=15) as server:
            server.ehlo()
            server.starttls(context=ssl_context)
            server.ehlo()
            server.login(smtp_email, smtp_password)
            server.sendmail(smtp_email, [to_email], msg.as_string())
        return
    except smtplib.SMTPAuthenticationError as exc:
        print(f"[SMTP ERROR 587 Auth] {repr(exc)}", flush=True)
        raise EmailDeliveryError(
            "Gmail SMTP authentication failed. Please check SMTP_EMAIL and your 16-character Google App Password in .env.",
            status_code=502,
        ) from exc
    except Exception as exc_587:
        print(f"[SMTP WARN 587 -> falling back to 465] {repr(exc_587)}", flush=True)

    # 2. Automatic fallback to SMTP_SSL on port 465
    try:
        with smtplib.SMTP_SSL(smtp_host, 465, context=ssl_context, timeout=15) as server:
            server.login(smtp_email, smtp_password)
            server.sendmail(smtp_email, [to_email], msg.as_string())
    except smtplib.SMTPAuthenticationError as exc:
        print(f"[SMTP ERROR 465 Auth] {repr(exc)}", flush=True)
        raise EmailDeliveryError(
            "Gmail SMTP authentication failed. Please check SMTP_EMAIL and your 16-character Google App Password in .env.",
            status_code=502,
        ) from exc
    except Exception as exc:
        print(f"[SMTP ERROR 465] {repr(exc)}", flush=True)
        raise EmailDeliveryError(
            f"Unable to send OTP email via {smtp_host} (ports 587/465): {repr(exc)}",
            status_code=502,
        ) from exc

def create_access_token(data: dict, expires_delta: timedelta = None) -> str:
    to_encode = data.copy()
    if "sub" in to_encode:
        to_encode["sub"] = str(to_encode["sub"])
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(days=7)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def decode_access_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except Exception as e:
        return None

def get_user_from_token(token: str):
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        return None
    try:
        user_id = int(payload["sub"])
    except (ValueError, TypeError):
        return None

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, name, email, phone, role, block, flat_number, house_no, is_verified, is_active FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()
    conn.close()
    if row and row['is_active']:
        return dict(row)
    return None


def convert_google_sheet_url_to_csv(sheet_url: str) -> str:
    """Convert any Google Sheets /edit URL into a direct CSV export URL."""
    url = (sheet_url or "").strip()
    if not url:
        return ""
    if "format=csv" in url or "output=csv" in url:
        return url

    match = re.search(r"https?://docs\.google\.com/spreadsheets/d/([a-zA-Z0-9_-]+)", url)
    if not match:
        return url

    sheet_id = match.group(1)
    parsed = urllib.parse.urlparse(url)
    query_params = urllib.parse.parse_qs(parsed.query)
    gid = None
    if "gid" in query_params and query_params["gid"]:
        gid = query_params["gid"][0]
    elif parsed.fragment and "gid=" in parsed.fragment:
        frag_match = re.search(r"gid=(\d+)", parsed.fragment)
        if frag_match:
            gid = frag_match.group(1)

    export_url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=csv"
    if gid:
        export_url += f"&gid={gid}"
    return export_url


def _infer_block_from_house_no(house_no: str) -> str:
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


def _extract_form_fields(row: dict) -> dict:
    """Extract name, house_no, email, and phone from a CSV row case-insensitively."""
    normalized = {(k or "").strip().lower(): (v or "").strip() for k, v in row.items() if k is not None}

    def pick(exact_keys, partial_keys):
        for ek in exact_keys:
            if ek in normalized and normalized[ek]:
                return normalized[ek]
        for col, val in normalized.items():
            if val and any(pk in col for pk in partial_keys):
                return val
        return ""

    email = pick(["email", "email address", "email id", "e-mail"], ["email", "e-mail"]).lower()
    name = pick(["name", "full name", "resident name", "your name"], ["name"])
    house_no = pick(
        ["house no", "house_no", "house number", "house", "flat no", "flat_number", "flat number", "flat"],
        ["house", "flat", "unit", "door"],
    )
    phone = pick(
        ["phone", "phone no", "phone_no", "phone number", "mobile", "mobile number", "contact"],
        ["phone", "mobile", "contact", "whatsapp"],
    )
    return {
        "name": name,
        "house_no": house_no,
        "email": email,
        "phone": phone,
    }


def _upsert_form_resident(cursor, name: str, house_no: str, email: str, phone: str) -> bool:
    """Insert a Google Form resident if email does not yet exist. Returns True if inserted."""
    clean_email = (email or "").strip().lower()
    if not clean_email or "@" not in clean_email:
        return False

    clean_name = (name or "").strip() or clean_email.split("@")[0]
    clean_house = (house_no or "").strip()
    clean_phone = (phone or "").strip() or "Not Provided"
    inferred_block = _infer_block_from_house_no(clean_house)

    cursor.execute(
        "SELECT id, name, house_no, flat_number, phone, block FROM users WHERE email = ?",
        (clean_email,),
    )
    existing = cursor.fetchone()
    if existing:
        # Enforce one account per email ID; only backfill missing profile fields if blank
        updates = []
        params = []
        if (not existing["name"] or existing["name"] == clean_email.split("@")[0]) and (name or "").strip():
            updates.append("name = ?")
            params.append(clean_name)
        if not (existing["house_no"] or "").strip() and clean_house:
            updates.append("house_no = ?")
            params.append(clean_house)
            if not (existing["flat_number"] or "").strip():
                updates.append("flat_number = ?")
                params.append(clean_house)
            if not (existing["block"] or "").strip() and inferred_block:
                updates.append("block = ?")
                params.append(inferred_block)
        if (not existing["phone"] or existing["phone"] == "Not Provided") and (phone or "").strip():
            updates.append("phone = ?")
            params.append(clean_phone)
        if updates:
            params.append(existing["id"])
            cursor.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", tuple(params))
        return False

    locked_placeholder_pwd = hash_password(secrets.token_urlsafe(32))

    cursor.execute(
        """
        INSERT INTO users (
            name, email, phone, password_hash, role,
            block, flat_number, house_no, is_verified, is_active
        ) VALUES (?, ?, ?, ?, 'resident', ?, ?, ?, 1, 1)
        """,
        (
            clean_name,
            clean_email,
            clean_phone,
            locked_placeholder_pwd,
            inferred_block,
            clean_house,
            clean_house,
        ),
    )
    return True


def _html_to_lines(html_text: str) -> list[str]:
    """Convert an HTML email body into clean non-empty text lines."""
    if not html_text:
        return []
    cleaned = re.sub(r"<(style|script)\b[^>]*>.*?</\1>", " ", html_text, flags=re.IGNORECASE | re.DOTALL)
    cleaned = re.sub(r"<br\s*/?>", "\n", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"</(?:p|div|tr|li|h[1-6]|td|th|dt|dd|section|article|table)>", "\n", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = html.unescape(cleaned)
    lines = []
    for raw_line in cleaned.splitlines():
        normalized = re.sub(r"\s+", " ", raw_line).strip()
        if normalized:
            lines.append(normalized)
    return lines


def _match_form_label(label: str):
    """Map a form question/label string to one of ('name', 'house_no', 'email', 'phone')."""
    norm = re.sub(r"[\s*:.\-_]+$", "", (label or "").strip().lower())
    norm = re.sub(r"\s+", " ", norm)
    if not norm or len(norm) > 60:
        return None

    exact_map = {
        "name": "name",
        "full name": "name",
        "resident name": "name",
        "your name": "name",
        "house no": "house_no",
        "house number": "house_no",
        "house": "house_no",
        "flat no": "house_no",
        "flat number": "house_no",
        "flat": "house_no",
        "unit no": "house_no",
        "unit number": "house_no",
        "door no": "house_no",
        "apartment no": "house_no",
        "email": "email",
        "email address": "email",
        "email id": "email",
        "e-mail": "email",
        "e-mail address": "email",
        "registered email": "email",
        "phone": "phone",
        "phone no": "phone",
        "phone number": "phone",
        "mobile": "phone",
        "mobile no": "phone",
        "mobile number": "phone",
        "contact": "phone",
        "contact no": "phone",
        "contact number": "phone",
        "whatsapp": "phone",
        "whatsapp number": "phone",
    }
    if norm in exact_map:
        return exact_map[norm]
    if "email" in norm or "e-mail" in norm:
        return "email"
    if any(k in norm for k in ("house no", "house number", "flat no", "flat number", "unit no")):
        return "house_no"
    if any(k in norm for k in ("phone", "mobile", "whatsapp")):
        return "phone"
    if norm.endswith(" name"):
        return "name"
    return None


def parse_google_form_email_body(plain_text: str = "", html_text: str = "") -> list[dict]:
    """Extract resident records (name, house_no, email, phone) from a Google Form notification email."""
    records = []
    for source_lines in (
        [re.sub(r"\s+", " ", ln).strip() for ln in (plain_text or "").splitlines() if ln.strip()],
        _html_to_lines(html_text),
    ):
        if not source_lines:
            continue

        current = {}
        i = 0
        while i < len(source_lines):
            line = source_lines[i]
            matched_inline = False

            # Check "Label: Value" / "Label - Value" / "Label = Value"
            inline_match = re.match(r"^([^:=\n]{2,55}?)\s*(?::|=|\s-\s)\s*(.+)$", line)
            if inline_match:
                key_part, val_part = inline_match.group(1), inline_match.group(2).strip()
                field_key = _match_form_label(key_part)
                if field_key and val_part:
                    if field_key in current and current.get("email"):
                        records.append(current)
                        current = {}
                    current[field_key] = val_part
                    matched_inline = True

            if not matched_inline:
                field_key = _match_form_label(line)
                if field_key and i + 1 < len(source_lines):
                    next_val = source_lines[i + 1].strip()
                    # Ensure the next line isn't another field label or footer boilerplate
                    if (
                        next_val
                        and not _match_form_label(next_val)
                        and "google form" not in next_val.lower()
                        and "view response" not in next_val.lower()
                    ):
                        if field_key in current and current.get("email"):
                            records.append(current)
                            current = {}
                        current[field_key] = next_val
                        i += 1
            i += 1

        if current.get("email"):
            records.append(current)
        if records:
            break

    cleaned_records = []
    seen_emails = set()
    for rec in records:
        raw_email = (rec.get("email") or "").strip()
        email_match = re.search(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+", raw_email)
        if not email_match:
            continue
        clean_email = email_match.group(0).strip().lower()
        if clean_email in seen_emails:
            continue
        seen_emails.add(clean_email)
        cleaned_records.append({
            "name": (rec.get("name") or "").strip(),
            "house_no": (rec.get("house_no") or "").strip(),
            "email": clean_email,
            "phone": (rec.get("phone") or "").strip(),
        })
    return cleaned_records


def sync_google_sheet_csv():
    """Fetch Google Form linked Google Sheet CSV (if configured) and import new residents."""
    raw_url = os.environ.get("GOOGLE_FORM_SHEET_CSV_URL", "").strip()
    if not raw_url:
        return {"success": True, "synced": 0, "skipped": 0, "message": "GOOGLE_FORM_SHEET_CSV_URL not configured"}

    if "docs.google.com/forms/" in raw_url and "docs.google.com/spreadsheets/" not in raw_url:
        print("[FormSync WARN] GOOGLE_FORM_SHEET_CSV_URL points to a Google Form URL, not a Google Sheet CSV URL; skipping CSV fetch.", flush=True)
        return {"success": True, "synced": 0, "skipped": 0, "message": "Skipped non-spreadsheet URL"}

    csv_url = convert_google_sheet_url_to_csv(raw_url)
    try:
        req = urllib.request.Request(
            csv_url,
            headers={"User-Agent": "CommunityCare-FormSync/1.0"},
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            csv_text = resp.read().decode("utf-8-sig", errors="replace")
    except Exception as exc:
        print(f"[FormSync WARN] Could not fetch Google Sheet CSV ({csv_url}): {repr(exc)}", flush=True)
        return {"success": False, "synced": 0, "skipped": 0, "error": f"Failed to fetch Google Sheet CSV: {str(exc)}"}

    reader = csv.DictReader(io.StringIO(csv_text))
    if not reader.fieldnames:
        return {"success": True, "synced": 0, "skipped": 0, "message": "Google Sheet CSV is empty"}

    conn = get_db()
    cursor = conn.cursor()
    synced = 0
    skipped = 0
    try:
        for row in reader:
            fields = _extract_form_fields(row)
            if not fields["email"] or "@" not in fields["email"]:
                skipped += 1
                continue
            inserted = _upsert_form_resident(
                cursor,
                fields["name"],
                fields["house_no"],
                fields["email"],
                fields["phone"],
            )
            if inserted:
                synced += 1
            else:
                skipped += 1
        conn.commit()
    except Exception as exc:
        conn.rollback()
        print(f"[FormSync ERROR] Database sync error: {repr(exc)}", flush=True)
        return {"success": False, "synced": 0, "skipped": skipped, "error": str(exc)}
    finally:
        conn.close()

    if synced > 0:
        print(f"[FormSync] Imported {synced} new resident(s) from Google Sheet (skipped {skipped}).", flush=True)
    return {"success": True, "synced": synced, "skipped": skipped, "message": f"Synced {synced} new resident(s)"}


def sync_google_form_residents():
    """Sync new residents from Gmail IMAP (samarthp906@gmail.com) and optional Google Sheet CSV."""
    try:
        from routes.auth_routes import sync_google_form_residents as _sync_impl
        return _sync_impl()
    except Exception as exc:
        print(f"[FormSync WARN] Falling back to CSV-only sync: {repr(exc)}", flush=True)
        return sync_google_sheet_csv()


def process_google_form_register(data: dict, provided_secret: str = ""):
    """Register a single resident pushed via Google Apps Script webhook (one account per email)."""
    expected_secret = os.environ.get("GOOGLE_FORM_SECRET", "community_care_form_2026").strip()
    if expected_secret and (provided_secret or "").strip() != expected_secret:
        return {"success": False, "error": "Invalid X-Form-Secret webhook credential"}, 401

    payload = data or {}
    email = (payload.get("email") or "").strip().lower()
    name = (payload.get("name") or "").strip()
    house_no = (
        payload.get("house_no")
        or payload.get("house")
        or payload.get("flat_number")
        or ""
    ).strip()
    phone = (payload.get("phone") or payload.get("phone_no") or payload.get("mobile") or "").strip()

    if not email or "@" not in email:
        return {"success": False, "error": "A valid email address is required"}, 400
    if not name:
        return {"success": False, "error": "Resident name is required"}, 400

    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT id FROM users WHERE email = ?", (email,))
        if cursor.fetchone():
            return {"success": False, "error": "An account with this email already exists"}, 409

        _upsert_form_resident(cursor, name, house_no, email, phone)
        conn.commit()
        return {
            "success": True,
            "message": f"Resident {name} registered successfully. Use Forgot Password -> OTP to set login password.",
            "email": email,
            "name": name,
            "house_no": house_no,
        }, 201
    finally:
        conn.close()


def _validate_user_otp(cursor, conn, email: str, otp: str):
    """Validate OTP existence, attempt limit, expiry, and match for a user."""
    cursor.execute(
        "SELECT id, otp_code, otp_expires_at, otp_attempts, is_verified, is_active FROM users WHERE email = ?",
        (email,),
    )
    user = cursor.fetchone()
    if not user:
        return None, ({"error": "This email is not registered with Shivaganga Silverline"}, 404)

    if not user["is_active"]:
        return None, ({"error": "Account is deactivated. Please contact management."}, 403)

    if not user["otp_code"] or not user["otp_expires_at"]:
        return None, ({"error": "No active OTP found. Please request a new one"}, 400)

    attempts = user["otp_attempts"] or 0
    if attempts >= MAX_OTP_ATTEMPTS:
        return None, ({"error": "Maximum OTP attempts exceeded. Please request a new one"}, 400)

    if is_otp_expired(user["otp_expires_at"]):
        return None, ({"error": "OTP expired. Please request a new one"}, 400)

    if not verify_otp_code(otp, user["otp_code"]):
        cursor.execute(
            "UPDATE users SET otp_attempts = COALESCE(otp_attempts, 0) + 1 WHERE id = ?",
            (user["id"],),
        )
        conn.commit()
        return None, ({"error": "Invalid OTP"}, 400)

    return user, None


def process_send_otp(email: str, purpose: str = "reset_password"):
    """Generate, persist, and email a 6-digit OTP for password reset or email verification."""
    normalized_email = (email or "").strip().lower()
    normalized_purpose = (purpose or "reset_password").strip()

    if not normalized_email:
        return {"error": "Email address is required"}, 400

    if normalized_purpose not in ("reset_password", "verify_email"):
        return {"error": "Invalid OTP purpose. Use 'reset_password' or 'verify_email'."}, 400

    # Ensure latest Google Form sheet entries are synced before lookup
    sync_google_form_residents()

    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT id, name, is_active FROM users WHERE email = ?", (normalized_email,))
        user = cursor.fetchone()
        if not user:
            return {"error": "This email is not registered with Shivaganga Silverline"}, 404

        if not user["is_active"]:
            return {"error": "Account is deactivated. Please contact management."}, 403

        otp_code = generate_otp_code()
        otp_hash = hash_otp(otp_code)
        expires_at = get_otp_expiry(OTP_EXPIRY_MINUTES)

        cursor.execute(
            "UPDATE users SET otp_code = ?, otp_expires_at = ?, otp_attempts = 0 WHERE id = ?",
            (otp_hash, expires_at, user["id"]),
        )
        send_otp_email(normalized_email, otp_code, normalized_purpose)
        conn.commit()
        return {"success": True, "message": "OTP sent to your email"}, 200
    except EmailDeliveryError as exc:
        conn.rollback()
        return {"error": exc.message}, exc.status_code
    except Exception as exc:
        conn.rollback()
        return {"error": f"Failed to process OTP request: {str(exc)}"}, 500
    finally:
        conn.close()


def process_verify_otp(email: str, otp: str):
    """Verify a submitted 6-digit OTP against the user's active OTP record."""
    normalized_email = (email or "").strip().lower()
    clean_otp = (otp or "").strip()

    if not normalized_email or not clean_otp:
        return {"error": "Email and OTP are required"}, 400

    if not (clean_otp.isdigit() and len(clean_otp) == 6):
        return {"error": "Please enter a valid 6-digit OTP"}, 400

    conn = get_db()
    cursor = conn.cursor()
    try:
        user, error_response = _validate_user_otp(cursor, conn, normalized_email, clean_otp)
        if error_response:
            return error_response

        cursor.execute("UPDATE users SET is_verified = 1 WHERE id = ?", (user["id"],))
        conn.commit()
        return {"success": True, "message": "OTP verified"}, 200
    finally:
        conn.close()


def process_reset_password(email: str, otp: str, new_password: str):
    """Re-verify OTP and expiration, update user's password hash, and clear OTP state."""
    normalized_email = (email or "").strip().lower()
    clean_otp = (otp or "").strip()
    password_val = new_password or ""

    if not (normalized_email and clean_otp and password_val):
        return {"error": "Email, OTP, and new password are required"}, 400

    if len(password_val) < 6:
        return {"error": "Password must be at least 6 characters long"}, 400

    conn = get_db()
    cursor = conn.cursor()
    try:
        user, error_response = _validate_user_otp(cursor, conn, normalized_email, clean_otp)
        if error_response:
            return error_response

        pwd_hash = hash_password(password_val)
        cursor.execute(
            """
            UPDATE users
            SET password_hash = ?, otp_code = NULL, otp_expires_at = NULL, otp_attempts = 0, is_verified = 1
            WHERE id = ?
            """,
            (pwd_hash, user["id"]),
        )
        conn.commit()
        return {"success": True, "message": "Password updated successfully. You can now log in."}, 200
    finally:
        conn.close()
