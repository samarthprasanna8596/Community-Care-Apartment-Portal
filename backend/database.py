import sqlite3
import os
import shutil
import tempfile
from werkzeug.security import generate_password_hash
from datetime import datetime, timedelta

_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_BUNDLED_DB_PATH = os.path.join(_PROJECT_ROOT, 'community_care.db')
_VERCEL_TMP_DB_PATH = os.path.join(tempfile.gettempdir(), 'community_care.db')
_IS_VERCEL_OR_READONLY = bool(os.environ.get('VERCEL')) or not os.access(_PROJECT_ROOT, os.W_OK)

DB_PATH = os.environ.get('DATABASE_PATH') or (_VERCEL_TMP_DB_PATH if _IS_VERCEL_OR_READONLY else _BUNDLED_DB_PATH)


def _ensure_db_file():
    if DB_PATH == _VERCEL_TMP_DB_PATH and not os.path.exists(DB_PATH) and os.path.exists(_BUNDLED_DB_PATH):
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        shutil.copy2(_BUNDLED_DB_PATH, DB_PATH)


def get_db():
    _ensure_db_file()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()

    # 1. Users Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone TEXT DEFAULT '',
        password_hash TEXT,
        role TEXT NOT NULL DEFAULT 'resident',
        block TEXT,
        flat_number TEXT,
        house_no TEXT,
        approval_status TEXT NOT NULL DEFAULT 'pending',
        auth_provider TEXT NOT NULL DEFAULT 'email',
        is_verified INTEGER DEFAULT 1,
        is_active INTEGER DEFAULT 1,
        avatar_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 2. Apartment Blocks & Flats
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS apartment_flats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        block TEXT NOT NULL,
        flat_number TEXT NOT NULL UNIQUE,
        floor INTEGER NOT NULL,
        bedrooms INTEGER DEFAULT 3,
        owner_name TEXT,
        contact_phone TEXT,
        intercom_number TEXT
    );
    ''')

    # 3. Staff Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS staff (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        trade TEXT NOT NULL,
        phone TEXT NOT NULL,
        shift TEXT DEFAULT 'Day (8 AM - 6 PM)',
        status TEXT DEFAULT 'On Duty',
        rating REAL DEFAULT 4.8,
        active_tasks INTEGER DEFAULT 0,
        completed_tasks INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 4. Complaints Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS complaints (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id TEXT UNIQUE NOT NULL,
        user_id INTEGER NOT NULL REFERENCES users(id),
        resident_name TEXT NOT NULL,
        block TEXT NOT NULL,
        flat_number TEXT NOT NULL,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'Medium',
        status TEXT NOT NULL DEFAULT 'Submitted',
        photo_url TEXT,
        assigned_staff_id INTEGER REFERENCES staff(id),
        assigned_staff_name TEXT,
        expected_resolution TIMESTAMP,
        is_confidential INTEGER DEFAULT 0,
        resolution_notes TEXT,
        resolved_at TIMESTAMP,
        closed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 5. Complaint Updates & Timeline History
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS complaint_updates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
        updated_by_name TEXT NOT NULL,
        updated_by_role TEXT NOT NULL,
        status_from TEXT,
        status_to TEXT,
        note TEXT NOT NULL,
        is_internal INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 6. Community Notices & Announcements
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS notices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        content TEXT NOT NULL,
        priority TEXT DEFAULT 'Normal',
        target_audience TEXT DEFAULT 'All Residents',
        attachment_url TEXT,
        posted_by TEXT DEFAULT 'Estate Manager',
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 7. Maintenance Invoices
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS maintenance_invoices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_number TEXT UNIQUE NOT NULL,
        user_id INTEGER REFERENCES users(id),
        resident_name TEXT NOT NULL,
        block TEXT NOT NULL,
        flat_number TEXT NOT NULL,
        month TEXT NOT NULL,
        amount REAL NOT NULL DEFAULT 3500.00,
        water_charges REAL DEFAULT 450.00,
        sinking_fund REAL DEFAULT 300.00,
        due_date DATE NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending',
        paid_at TIMESTAMP,
        payment_method TEXT,
        transaction_ref TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 8. Maintenance Expenses
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS maintenance_expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        amount REAL NOT NULL,
        expense_date DATE NOT NULL,
        vendor TEXT NOT NULL,
        invoice_ref TEXT,
        recorded_by TEXT NOT NULL,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 9. Resident Feedback & Ratings
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        complaint_id INTEGER REFERENCES complaints(id),
        user_id INTEGER REFERENCES users(id),
        resident_name TEXT NOT NULL,
        flat TEXT NOT NULL,
        category TEXT NOT NULL,
        rating INTEGER NOT NULL,
        comments TEXT,
        recurring_issue INTEGER DEFAULT 0,
        suggestions TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 10. Visitors & Security Gate Logs
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS visitors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pass_code TEXT UNIQUE NOT NULL,
        visitor_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        block TEXT NOT NULL,
        flat_number TEXT NOT NULL,
        purpose TEXT NOT NULL,
        vehicle_no TEXT,
        entry_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        exit_time TIMESTAMP,
        status TEXT DEFAULT 'Inside',
        approved_by TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 11. Facility Bookings
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS facility_bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER REFERENCES users(id),
        resident_name TEXT NOT NULL,
        flat TEXT NOT NULL,
        facility_name TEXT NOT NULL,
        booking_date DATE NOT NULL,
        time_slot TEXT NOT NULL,
        status TEXT DEFAULT 'Confirmed',
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 12. Audit Logs
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor_name TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        details TEXT NOT NULL,
        ip_address TEXT DEFAULT '127.0.0.1',
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    # 13. Notifications
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recipient_role TEXT,
        recipient_user_id INTEGER,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        category TEXT NOT NULL,
        link TEXT,
        is_read INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    ''')

    conn.commit()

    # Safe schema migration for existing users table
    cursor.execute("PRAGMA table_info(users)")
    col_info = cursor.fetchall()
    existing_cols = {row[1]: row for row in col_info}

    # If password_hash or phone still has NOT NULL constraint, rebuild users table safely
    pwd_col = existing_cols.get("password_hash")
    phone_col = existing_cols.get("phone")
    needs_rebuild = (pwd_col is not None and pwd_col[3] == 1) or (phone_col is not None and phone_col[3] == 1)

    if needs_rebuild:
        conn.commit()
        conn.execute("PRAGMA foreign_keys = OFF;")
        cursor = conn.cursor()
        cursor.execute('''
        CREATE TABLE users_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            phone TEXT DEFAULT '',
            password_hash TEXT,
            role TEXT NOT NULL DEFAULT 'resident',
            block TEXT,
            flat_number TEXT,
            house_no TEXT,
            approval_status TEXT NOT NULL DEFAULT 'pending',
            auth_provider TEXT NOT NULL DEFAULT 'email',
            is_verified INTEGER DEFAULT 1,
            is_active INTEGER DEFAULT 1,
            avatar_url TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        ''')
        has_house = "house_no" in existing_cols
        has_approval = "approval_status" in existing_cols
        has_provider = "auth_provider" in existing_cols
        house_expr = "COALESCE(NULLIF(TRIM(house_no), ''), flat_number)" if has_house else "flat_number"
        approval_expr = "COALESCE(NULLIF(TRIM(approval_status), ''), 'approved')" if has_approval else "'approved'"
        provider_expr = "COALESCE(NULLIF(TRIM(auth_provider), ''), 'email')" if has_provider else "'email'"
        cursor.execute(f'''
        INSERT INTO users_new (
            id, name, email, phone, password_hash, role,
            block, flat_number, house_no, approval_status, auth_provider,
            is_verified, is_active, avatar_url, created_at
        )
        SELECT
            id, name, LOWER(TRIM(email)), COALESCE(phone, ''), password_hash, role,
            block, flat_number, {house_expr}, {approval_expr}, {provider_expr},
            COALESCE(is_verified, 1), COALESCE(is_active, 1), avatar_url, created_at
        FROM users;
        ''')
        cursor.execute("DROP TABLE users;")
        cursor.execute("ALTER TABLE users_new RENAME TO users;")
        conn.commit()
        conn.execute("PRAGMA foreign_keys = ON;")
        cursor = conn.cursor()
        print("Migrated users table: password_hash is now nullable with approval_status & auth_provider.")
    else:
        required_user_columns = [
            ("name", "TEXT NOT NULL DEFAULT ''"),
            ("house_no", "TEXT"),
            ("email", "TEXT"),
            ("phone", "TEXT DEFAULT ''"),
            ("password_hash", "TEXT"),
            ("approval_status", "TEXT NOT NULL DEFAULT 'approved'"),
            ("auth_provider", "TEXT NOT NULL DEFAULT 'email'"),
            ("is_verified", "INTEGER DEFAULT 1"),
        ]
        for col_name, col_def in required_user_columns:
            if col_name not in existing_cols:
                cursor.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_def}")
                print(f"Migrated users table: added column '{col_name}'.")

    # Backfill house_no from flat_number and normalize emails to lowercase
    cursor.execute(
        "UPDATE users SET house_no = flat_number WHERE (house_no IS NULL OR TRIM(house_no) = '') AND flat_number IS NOT NULL AND TRIM(flat_number) != ''"
    )
    cursor.execute(
        "UPDATE users SET email = LOWER(TRIM(email)) WHERE email IS NOT NULL AND email != LOWER(TRIM(email))"
    )
    cursor.execute(
        "UPDATE users SET approval_status = 'approved' WHERE approval_status IS NULL OR TRIM(approval_status) = ''"
    )
    cursor.execute(
        "UPDATE users SET auth_provider = 'email' WHERE auth_provider IS NULL OR TRIM(auth_provider) = ''"
    )
    # Migrate legacy default manager account to updated Kiran credentials if still present
    cursor.execute("SELECT id FROM users WHERE role = 'manager' AND email = 'manager@silverline.com'")
    legacy_mgr = cursor.fetchone()
    if legacy_mgr:
        cursor.execute(
            """
            UPDATE users
            SET name = 'Kiran', email = 'kiran96@gmail.com', phone = '+91 96328 81970', password_hash = ?, approval_status = 'approved'
            WHERE id = ?
            """,
            (generate_password_hash("1234"), legacy_mgr[0]),
        )
        print("Migrated manager account to Kiran (kiran96@gmail.com).")
    conn.commit()

    # Check if seed data exists
    cursor.execute("SELECT COUNT(*) FROM users")
    count = cursor.fetchone()[0]
    if count == 0:
        seed_data(conn)

    conn.close()
    print("Database initialized and verified.")

def seed_data(conn):
    cursor = conn.cursor()
    print("Initializing clean baseline configuration for Shivaganga Silverline...")

    # 1. Staff Members (Clean state with 0 active/completed tasks)
    staff_members = [
        ("Manjunath K.", "Plumber", "+91 98450 12345", "Day (8 AM - 6 PM)", "On Duty", 4.9, 0, 0),
        ("Srinivas Murthy", "Electrician", "+91 98451 23456", "Day (8 AM - 6 PM)", "On Duty", 4.8, 0, 0),
        ("Anand Kumar", "Lift Maintenance Technician", "+91 98452 34567", "Rotational Shift", "On Duty", 4.9, 0, 0),
        ("Lakshmi Devi", "Housekeeping Staff", "+91 98453 45678", "Morning (7 AM - 3 PM)", "On Duty", 4.7, 0, 0),
        ("Gururaj Shetty", "Security Personnel", "+91 98454 56789", "Day Shift (6 AM - 6 PM)", "On Duty", 4.8, 0, 0),
        ("Suresh B.", "General Maintenance Staff", "+91 98455 67890", "General (9 AM - 6 PM)", "On Duty", 4.6, 0, 0)
    ]
    cursor.executemany('''
    INSERT INTO staff (name, trade, phone, shift, status, rating, active_tasks, completed_tasks)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', staff_members)

    # 2. Authentication Accounts (1 Manager Kiran, 4 Resident demo accounts)
    # Manager password: 1234
    manager_pwd = generate_password_hash("1234")
    # Resident password: resident123
    resident_pwd = generate_password_hash("resident123")

    users = [
        ("Kiran", "kiran96@gmail.com", "+91 96328 81970", manager_pwd, "manager", None, None, None, "approved", "email", 1, 1),
        ("Ananya Sharma", "ananya.sharma@silverline.com", "+91 98860 11223", resident_pwd, "resident", "Block A", "A-204", "A-204", "approved", "email", 1, 1),
        ("Vikram Rao", "vikram.rao@silverline.com", "+91 98860 22334", resident_pwd, "resident", "Block B", "B-402", "B-402", "approved", "email", 1, 1),
        ("Priya Nair", "priya.nair@silverline.com", "+91 98860 33445", resident_pwd, "resident", "Block C", "C-101", "C-101", "approved", "email", 1, 1),
        ("Karthik Sundaram", "karthik.s@silverline.com", "+91 98860 44556", resident_pwd, "resident", "Block D", "D-303", "D-303", "approved", "email", 1, 1)
    ]
    cursor.executemany('''
    INSERT INTO users (name, email, phone, password_hash, role, block, flat_number, house_no, approval_status, auth_provider, is_verified, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', users)

    # 3. Apartment Flats Configuration (120 units across 4 blocks)
    flats = []
    blocks = ['Block A', 'Block B', 'Block C', 'Block D']
    for b in blocks:
        for floor in range(1, 5):
            for num in range(1, 5):
                flat_no = f"{b[6]}-{floor}0{num}"
                flats.append((b, flat_no, floor, 3, f"Owner of {flat_no}", "+91 98000 00000", f"1{floor}0{num}"))
    cursor.executemany('''
    INSERT INTO apartment_flats (block, flat_number, floor, bedrooms, owner_name, contact_phone, intercom_number)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', flats)

    # Zero dummy operational records: Complaints, Notices, Invoices, Expenses,
    # Feedback, Visitors, Facility Bookings, Audit Logs, and Notifications start completely blank.
    conn.commit()
    print("Baseline master configuration initialized with zero operational dummy records.")

if __name__ == '__main__':
    init_db()

