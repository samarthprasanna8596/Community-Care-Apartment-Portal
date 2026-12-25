from datetime import datetime
from starlette.responses import JSONResponse
from starlette.requests import Request
from database import get_db

async def get_stats(request: Request):
    conn = get_db()
    cursor = conn.cursor()

    # Total approved/active residents
    cursor.execute("SELECT COUNT(*) FROM users WHERE role = 'resident' AND COALESCE(is_active, 1) = 1 AND LOWER(TRIM(COALESCE(approval_status, 'approved'))) = 'approved'")
    total_residents = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM users WHERE role = 'resident' AND LOWER(TRIM(COALESCE(approval_status, ''))) = 'pending'")
    pending_resident_requests = cursor.fetchone()[0]

    # Total complaints
    cursor.execute("SELECT COUNT(*) FROM complaints")
    total_complaints = cursor.fetchone()[0]

    # Pending complaints
    cursor.execute("SELECT COUNT(*) FROM complaints WHERE status IN ('Submitted', 'Acknowledged')")
    pending_complaints = cursor.fetchone()[0]

    # In progress complaints
    cursor.execute("SELECT COUNT(*) FROM complaints WHERE status IN ('Assigned', 'In Progress', 'Waiting for Parts')")
    in_progress_complaints = cursor.fetchone()[0]

    # Resolved complaints
    cursor.execute("SELECT COUNT(*) FROM complaints WHERE status IN ('Resolved', 'Closed')")
    resolved_complaints = cursor.fetchone()[0]

    # New complaints today
    today_str = datetime.now().strftime('%Y-%m-%d')
    cursor.execute("SELECT COUNT(*) FROM complaints WHERE DATE(created_at) = ?", (today_str,))
    new_today = cursor.fetchone()[0]

    # Overdue complaints
    cursor.execute('''
    SELECT COUNT(*) FROM complaints 
    WHERE expected_resolution IS NOT NULL 
      AND expected_resolution < CURRENT_TIMESTAMP 
      AND status NOT IN ('Resolved', 'Closed')
    ''')
    overdue_complaints = cursor.fetchone()[0]

    # Calculate average resolution time (hours)
    cursor.execute('''
    SELECT created_at, resolved_at FROM complaints 
    WHERE resolved_at IS NOT NULL
    ''')
    res_rows = cursor.fetchall()
    total_diff_hours = 0
    count_res = 0
    for r in res_rows:
        try:
            t1 = datetime.strptime(r[0].split('.')[0], '%Y-%m-%d %H:%M:%S')
            t2 = datetime.strptime(r[1].split('.')[0], '%Y-%m-%d %H:%M:%S')
            diff = (t2 - t1).total_seconds() / 3600.0
            if diff > 0:
                total_diff_hours += diff
                count_res += 1
        except Exception:
            pass
    
    avg_resolution_time = round(total_diff_hours / count_res, 1) if count_res > 0 else 0.0

    # Complaints by Category
    cursor.execute('''
    SELECT category, COUNT(*) as count 
    FROM complaints 
    GROUP BY category
    ''')
    category_counts = {r['category']: r['count'] for r in cursor.fetchall()}

    # Ensure all 7 categories are present
    categories_all = [
        "Plumbing and Water Supply",
        "Electrical and Power Backup",
        "Elevators and Common Infrastructure",
        "Security and Parking",
        "Housekeeping and Hygiene",
        "Noise, Pets and Community Etiquette",
        "Administrative and Communication Issues"
    ]
    formatted_categories = []
    for cat in categories_all:
        formatted_categories.append({
            "category": cat,
            "count": category_counts.get(cat, 0)
        })

    # Maintenance collection summary
    cursor.execute("SELECT SUM(amount) FROM maintenance_invoices WHERE status = 'Paid'")
    total_collected = cursor.fetchone()[0] or 0.0

    cursor.execute("SELECT SUM(amount) FROM maintenance_invoices WHERE status IN ('Pending', 'Overdue')")
    total_pending = cursor.fetchone()[0] or 0.0

    cursor.execute("SELECT SUM(amount) FROM maintenance_expenses")
    total_expenses = cursor.fetchone()[0] or 0.0

    # Staff summary
    cursor.execute("SELECT COUNT(*) FROM staff WHERE status = 'On Duty'")
    active_staff = cursor.fetchone()[0]

    conn.close()

    return JSONResponse({
        "total_residents": total_residents,
        "pending_resident_requests": pending_resident_requests,
        "total_complaints": total_complaints,
        "pending_complaints": pending_complaints,
        "in_progress_complaints": in_progress_complaints,
        "resolved_complaints": resolved_complaints,
        "new_today": new_today,
        "overdue_complaints": overdue_complaints,
        "avg_resolution_time_hours": avg_resolution_time,
        "resolution_rate_percent": round((resolved_complaints / total_complaints * 100), 1) if total_complaints > 0 else 0.0,
        "categories": formatted_categories,
        "financials": {
            "total_collected": total_collected,
            "total_pending": total_pending,
            "total_expenses": total_expenses,
            "collection_rate": round(total_collected / (total_collected + total_pending) * 100, 1) if (total_collected + total_pending) > 0 else 0
        },
        "active_staff_count": active_staff
    })

