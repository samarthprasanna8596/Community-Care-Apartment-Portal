import random
from datetime import datetime
from starlette.responses import JSONResponse
from starlette.requests import Request
from database import get_db
from auth import get_user_from_token

async def get_invoices(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

    status = request.query_params.get("status", "")
    month = request.query_params.get("month", "")

    conn = get_db()
    cursor = conn.cursor()

    query = "SELECT * FROM maintenance_invoices WHERE 1=1"
    args = []

    if user["role"] == "resident":
        query += " AND user_id = ?"
        args.append(user["id"])

    if status:
        query += " AND status = ?"
        args.append(status)

    if month:
        query += " AND month = ?"
        args.append(month)

    query += " ORDER BY created_at DESC"
    cursor.execute(query, tuple(args))
    invoices = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return JSONResponse({"invoices": invoices})

async def pay_invoice(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    invoice_id = data.get("invoice_id")
    payment_method = data.get("payment_method", "UPI")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM maintenance_invoices WHERE id = ?", (invoice_id,))
    invoice = cursor.fetchone()

    if not invoice:
        conn.close()
        return JSONResponse({"error": "Invoice not found"}, status_code=404)

    if user["role"] == "resident" and invoice["user_id"] != user["id"]:
        conn.close()
        return JSONResponse({"error": "Forbidden"}, status_code=403)

    txn_ref = f"TXN-{payment_method.upper()}-{random.randint(10000000, 99999999)}"
    paid_at = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

    cursor.execute('''
    UPDATE maintenance_invoices
    SET status = 'Paid',
        paid_at = ?,
        payment_method = ?,
        transaction_ref = ?
    WHERE id = ?
    ''', (paid_at, payment_method, txn_ref, invoice_id))

    # Audit log
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, ?, 'PAYMENT_RECORDED', ?, ?)
    ''', (user["name"], user["role"], invoice["invoice_number"], f"Paid ₹{invoice['amount']} via {payment_method}. Txn: {txn_ref}"))

    conn.commit()
    cursor.execute("SELECT * FROM maintenance_invoices WHERE id = ?", (invoice_id,))
    updated_inv = dict(cursor.fetchone())
    conn.close()

    return JSONResponse({
        "success": True,
        "message": f"Payment of ₹{invoice['amount']} successful!",
        "invoice": updated_inv
    })

async def generate_invoices(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user or user["role"] != "manager":
        return JSONResponse({"error": "Manager access required"}, status_code=403)

    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    month = data.get("month", datetime.now().strftime('%B %Y'))
    amount = float(data.get("amount", 3500.00))
    water_charges = float(data.get("water_charges", 450.00))
    sinking_fund = float(data.get("sinking_fund", 300.00))
    due_date = data.get("due_date", (datetime.now().replace(day=20)).strftime('%Y-%m-%d'))

    conn = get_db()
    cursor = conn.cursor()

    # Get all registered residents
    cursor.execute("SELECT id, name, block, flat_number FROM users WHERE role = 'resident' AND is_active = 1")
    residents = cursor.fetchall()

    generated_count = 0
    for r in residents:
        inv_no = f"INV-{datetime.now().strftime('%Y%m')}-{r['flat_number'].replace('-', '')}"
        try:
            cursor.execute('''
            INSERT INTO maintenance_invoices (
                invoice_number, user_id, resident_name, block, flat_number,
                month, amount, water_charges, sinking_fund, due_date, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
            ''', (inv_no, r["id"], r["name"], r["block"], r["flat_number"], month, amount, water_charges, sinking_fund, due_date))
            generated_count += 1
        except Exception:
            # Invoice might already exist for this month
            pass

    # Audit log
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'GENERATE_INVOICES', ?, ?)
    ''', (user["name"], month, f"Generated {generated_count} invoices of ₹{amount} each."))

    conn.commit()
    conn.close()

    return JSONResponse({
        "success": True,
        "message": f"Successfully generated {generated_count} invoices for {month}."
    })

async def get_expenses(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM maintenance_expenses ORDER BY expense_date DESC")
    expenses = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return JSONResponse({"expenses": expenses})

async def add_expense(request: Request):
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
    category = data.get("category", "General Maintenance").strip()
    amount = float(data.get("amount", 0.0))
    expense_date = data.get("expense_date", datetime.now().strftime('%Y-%m-%d'))
    vendor = data.get("vendor", "").strip()
    invoice_ref = data.get("invoice_ref", "")
    notes = data.get("notes", "")

    if not (title and amount > 0 and vendor):
        return JSONResponse({"error": "Title, valid amount, and vendor are required"}, status_code=400)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    INSERT INTO maintenance_expenses (title, category, amount, expense_date, vendor, invoice_ref, recorded_by, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (title, category, amount, expense_date, vendor, invoice_ref, user["name"], notes))

    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'manager', 'RECORD_EXPENSE', ?, ?)
    ''', (user["name"], title, f"Amount: ₹{amount}, Vendor: {vendor}"))

    conn.commit()
    conn.close()

    return JSONResponse({"success": True, "message": "Expense recorded successfully."})

