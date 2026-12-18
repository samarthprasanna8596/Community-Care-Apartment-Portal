import os
import sys

# Ensure backend directory in path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))

from app import app
from database import init_db

def run_tests():
    print("==================================================", flush=True)
    print("RUNNING SHIVAGANGA SILVERLINE INTEGRATION TEST SUITE", flush=True)
    print("==================================================", flush=True)
    init_db()
    client = app.test_client()

    # 1. Test Homepage
    res = client.get("/")
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    assert "Shivaganga Silverline" in res.get_data(as_text=True)
    print("✓ 1. Public Homepage loaded successfully", flush=True)

    # 2. Test Stats API
    res = client.get("/api/stats")
    assert res.status_code == 200
    data = res.get_json()
    assert data["total_residents"] >= 4
    assert data["total_complaints"] >= 8
    assert len(data["categories"]) == 7
    print(f"✓ 2. Stats API verified: {data['total_residents']} residents, {data['total_complaints']} complaints, 7 categories", flush=True)

    # 3. Test Resident Login
    res = client.post("/api/auth/resident/login", json={
        "email": "ananya.sharma@silverline.com",
        "password": "resident123"
    })
    assert res.status_code == 200
    res_data = res.get_json()
    assert res_data["success"] is True
    resident_token = res_data["token"]
    print("✓ 3. Resident login verified for Ananya Sharma (A-204)", flush=True)

    # 4. Test Manager Login
    res = client.post("/api/auth/manager/login", json={
        "email": "kiran96@gmail.com",
        "password": "1234"
    })
    assert res.status_code == 200
    mgr_data = res.get_json()
    assert mgr_data["success"] is True
    manager_token = mgr_data["token"]
    print("✓ 4. Manager login verified for Kiran (Estate Manager)", flush=True)

    # 5. Test Resident Complaints List
    res = client.get("/api/complaints", headers={"Authorization": f"Bearer {resident_token}"})
    assert res.status_code == 200
    my_complaints = res.get_json()["complaints"]
    assert len(my_complaints) >= 1
    print(f"✓ 5. Resident complaints fetch verified ({len(my_complaints)} tickets for A-204)", flush=True)

    # 6. Test Resident Creating a New Complaint
    res = client.post("/api/complaints", headers={"Authorization": f"Bearer {resident_token}"}, json={
        "category": "Plumbing and Water Supply",
        "title": "Kitchen faucet leaking constantly",
        "description": "Continuous water drop from kitchen tap mixer under sink.",
        "priority": "High",
        "block": "Block A",
        "flat_number": "A-204"
    })
    assert res.status_code == 201
    created = res.get_json()
    new_ticket_id = created["ticket_id"]
    new_id = created["complaint"]["id"]
    assert new_ticket_id.startswith("SSL-2026-")
    print(f"✓ 6. Resident complaint creation verified: Generated {new_ticket_id}", flush=True)

    # 7. Test Manager Viewing All Complaints
    res = client.get("/api/complaints", headers={"Authorization": f"Bearer {manager_token}"})
    assert res.status_code == 200
    all_complaints = res.get_json()["complaints"]
    assert any(c["ticket_id"] == new_ticket_id for c in all_complaints)
    print(f"✓ 7. Manager triage view verified ({len(all_complaints)} total complaints listed)", flush=True)

    # 8. Test Manager Assigning Staff
    res = client.patch(f"/api/complaints/{new_id}/assign", headers={"Authorization": f"Bearer {manager_token}"}, json={
        "staff_id": 1 # Manjunath K. (Plumber)
    })
    assert res.status_code == 200
    assert res.get_json()["complaint"]["assigned_staff_name"] == "Manjunath K."
    print("✓ 8. Manager staff assignment verified (Assigned to Manjunath K.)", flush=True)

    # 9. Test Manager Updating Status with Timeline Note
    res = client.patch(f"/api/complaints/{new_id}/status", headers={"Authorization": f"Bearer {manager_token}"}, json={
        "status": "In Progress",
        "note": "Plumber visited flat A-204. Replacing rubber washer.",
        "expected_resolution": "2026-11-15 16:00:00"
    })
    assert res.status_code == 200
    assert res.get_json()["complaint"]["status"] == "In Progress"
    print("✓ 9. Manager status transition verified (Updated to 'In Progress')", flush=True)

    # 10. Test Complaint Detail & Timeline History
    res = client.get(f"/api/complaints/{new_ticket_id}", headers={"Authorization": f"Bearer {resident_token}"})
    assert res.status_code == 200
    detail = res.get_json()
    assert len(detail["timeline"]) >= 2
    print(f"✓ 10. Visual timeline verified: {len(detail['timeline'])} historical stages logged", flush=True)

    # 11. Test Resolving and Submitting Feedback
    res = client.patch(f"/api/complaints/{new_id}/status", headers={"Authorization": f"Bearer {manager_token}"}, json={
        "status": "Resolved",
        "note": "Faucet mixer repaired and tested. No further leaks."
    })
    assert res.status_code == 200

    res = client.post(f"/api/complaints/{new_id}/feedback", headers={"Authorization": f"Bearer {resident_token}"}, json={
        "rating": 5,
        "comments": "Excellent work by Manjunath. Prompt and clean service.",
        "recurring_issue": False
    })
    assert res.status_code == 200
    print("✓ 11. Resident rating & feedback verified (5-star review recorded)", flush=True)

    # 12. Test Maintenance Invoices & Payment
    res = client.get("/api/maintenance/invoices", headers={"Authorization": f"Bearer {resident_token}"})
    assert res.status_code == 200
    my_invoices = res.get_json()["invoices"]
    pending_inv = next((inv for inv in my_invoices if inv["status"] == "Pending"), None)
    if pending_inv:
        pay_res = client.post("/api/maintenance/pay", headers={"Authorization": f"Bearer {resident_token}"}, json={
            "invoice_id": pending_inv["id"],
            "payment_method": "UPI"
        })
        assert pay_res.status_code == 200
        assert pay_res.get_json()["invoice"]["status"] == "Paid"
        assert pay_res.get_json()["invoice"]["transaction_ref"].startswith("TXN-UPI-")
        print(f"✓ 12. Maintenance payment verified for invoice {pending_inv['invoice_number']} via UPI", flush=True)

    # 13. Test Notices API
    res = client.get("/api/notices")
    assert res.status_code == 200
    assert len(res.get_json()["notices"]) >= 4
    print("✓ 13. Society notices list verified", flush=True)

    # 14. Test Staff API
    res = client.get("/api/staff")
    assert res.status_code == 200
    assert len(res.get_json()["staff"]) >= 6
    print("✓ 14. Maintenance staff roster verified (6 trades)", flush=True)

    # 15. Test Visitors & Security Gate Pass
    res = client.post("/api/visitors/pass", headers={"Authorization": f"Bearer {resident_token}"}, json={
        "visitor_name": "Suresh Raina",
        "phone": "+91 99887 76655",
        "purpose": "Guest",
        "vehicle_no": "KA-01-AB-9999"
    })
    assert res.status_code == 200
    pass_code = res.get_json()["pass_code"]
    assert pass_code.startswith("VIS-")
    print(f"✓ 15. Visitor gate pass generation verified ({pass_code})", flush=True)

    # 16. Test Facility Booking
    res = client.post("/api/facilities/book", headers={"Authorization": f"Bearer {resident_token}"}, json={
        "facility_name": "Clubhouse Party Hall",
        "booking_date": "2026-11-25",
        "time_slot": "Night 7 PM - 11 PM",
        "notes": "Anniversary gathering"
    })
    assert res.status_code == 200
    print("✓ 16. Amenity facility reservation verified", flush=True)

    # 17. Test Resident Access Request -> Manager Approval -> Set Password -> Login
    test_email = "aarav.test@silverline.com"
    res = client.post("/api/auth/resident/request-access", json={
        "name": "Aarav Kulkarni",
        "house_no": "A-102",
        "email": test_email,
        "phone": "+91 98765 43210",
        "auth_provider": "email"
    })
    assert res.status_code in (200, 201)
    assert res.get_json()["status"] == "pending"

    req_list = client.get("/api/auth/manager/resident-requests", headers={"Authorization": f"Bearer {manager_token}"})
    assert req_list.status_code == 200
    pending_row = next((r for r in req_list.get_json()["requests"] if r["email"] == test_email), None)
    assert pending_row is not None

    app_res = client.post(f"/api/auth/manager/resident-requests/{pending_row['id']}/approve", headers={"Authorization": f"Bearer {manager_token}"})
    assert app_res.status_code == 200

    set_res = client.post("/api/auth/resident/set-password", json={
        "email": test_email,
        "password": "secret123"
    })
    assert set_res.status_code == 200
    assert set_res.get_json()["success"] is True

    login_res = client.post("/api/auth/resident/login", json={
        "email": test_email,
        "password": "secret123"
    })
    assert login_res.status_code == 200
    assert login_res.get_json()["user"]["name"] == "Aarav Kulkarni"
    print("✓ 17. Resident request-access -> manager approval -> set-password -> login verified", flush=True)

    # 18. Test Audit Logs
    res = client.get("/api/audit-logs", headers={"Authorization": f"Bearer {manager_token}"})
    assert res.status_code == 200
    assert len(res.get_json()["logs"]) >= 5
    print(f"✓ 18. Audit logs verified ({len(res.get_json()['logs'])} manager action entries)", flush=True)

    print("==================================================", flush=True)
    print("ALL 18 INTEGRATION TEST SUITES PASSED SUCCESSFULLY!", flush=True)
    print("==================================================", flush=True)

if __name__ == "__main__":
    run_tests()
