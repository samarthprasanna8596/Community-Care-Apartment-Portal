from datetime import datetime
from starlette.responses import JSONResponse
from starlette.requests import Request
from database import get_db
from auth import get_user_from_token

FACILITIES = [
    {
        "id": "clubhouse_hall",
        "name": "Clubhouse Party Hall",
        "capacity": "80 Guests",
        "timing": "9 AM - 11 PM",
        "description": "Air-conditioned banquet space with audio system and dining setup for family celebrations and private gatherings.",
        "image": "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=800&q=80"
    },
    {
        "id": "badminton_court",
        "name": "Indoor Badminton Court",
        "capacity": "4 Players",
        "timing": "6 AM - 10 PM",
        "description": "Synthetic wooden indoor court with high-lumen floodlights and spectator seating.",
        "image": "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&q=80"
    },
    {
        "id": "swimming_pool",
        "name": "Swimming Pool & Kid's Splash Deck",
        "capacity": "25 Swimmers",
        "timing": "6:30 AM - 8:30 PM",
        "description": "Ozone-filtered 25m lap pool with dedicated shallow deck and certified lifeguard supervision.",
        "image": "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=800&q=80"
    },
    {
        "id": "gym_fitness",
        "name": "Fitness Gymnasium & Aerobics Studio",
        "capacity": "20 Residents",
        "timing": "5:30 AM - 10:30 PM",
        "description": "Fully equipped gymnasium with treadmills, cross-trainers, multi-gym stations and free weights.",
        "image": "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80"
    }
]

async def get_facilities(request: Request):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    SELECT * FROM facility_bookings 
    WHERE booking_date >= DATE('now') 
    ORDER BY booking_date ASC, time_slot ASC
    ''')
    bookings = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return JSONResponse({
        "facilities": FACILITIES,
        "bookings": bookings
    })

async def book_facility(request: Request):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    user = get_user_from_token(token)

    if not user:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

    try:
        data = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    facility_name = data.get("facility_name", "").strip()
    booking_date = data.get("booking_date", "").strip()
    time_slot = data.get("time_slot", "").strip()
    notes = data.get("notes", "").strip()

    if not (facility_name and booking_date and time_slot):
        return JSONResponse({"error": "Facility, date, and time slot are required"}, status_code=400)

    conn = get_db()
    cursor = conn.cursor()

    # Check for slot collision
    cursor.execute('''
    SELECT id FROM facility_bookings 
    WHERE facility_name = ? AND booking_date = ? AND time_slot = ? AND status = 'Confirmed'
    ''', (facility_name, booking_date, time_slot))
    if cursor.fetchone():
        conn.close()
        return JSONResponse({"error": "This time slot is already booked. Please choose another date or slot."}, status_code=400)

    cursor.execute('''
    INSERT INTO facility_bookings (user_id, resident_name, flat, facility_name, booking_date, time_slot, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, 'Confirmed', ?)
    ''', (user["id"], user["name"], f"{user['block']} {user['flat_number']}", facility_name, booking_date, time_slot, notes))

    # Audit log
    cursor.execute('''
    INSERT INTO audit_logs (actor_name, actor_role, action, target, details)
    VALUES (?, 'resident', 'BOOK_FACILITY', ?, ?)
    ''', (user["name"], facility_name, f"Date: {booking_date}, Slot: {time_slot}"))

    conn.commit()
    conn.close()

    return JSONResponse({"success": True, "message": f"{facility_name} reserved for {booking_date} ({time_slot})!"})

