import os
import sys
from flask import Blueprint, request, jsonify

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

try:
    from dotenv import load_dotenv
    _ROOT_DIR = os.path.dirname(_BACKEND_DIR)
    load_dotenv(os.path.join(_ROOT_DIR, ".env"))
except ImportError:
    pass

from auth import (
    get_user_from_token,
    authenticate_manager,
    authenticate_resident,
    request_resident_access,
    set_resident_password,
    list_pending_resident_requests,
    set_resident_approval_status,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _extract_bearer_user():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    return get_user_from_token(token)


_event_broadcaster = None


def set_event_broadcaster(fn):
    """Register the Flask SSE broadcast_event callback without circular imports."""
    global _event_broadcaster
    _event_broadcaster = fn


def _emit_sse(event_dict):
    """Broadcast real-time SSE events when running inside Flask app."""
    if _event_broadcaster is not None:
        try:
            _event_broadcaster(event_dict)
            return
        except Exception:
            pass
    try:
        mod = sys.modules.get("app") or sys.modules.get("__main__")
        if mod and hasattr(mod, "broadcast_event"):
            mod.broadcast_event(event_dict)
    except Exception:
        pass


@auth_bp.route("/manager/login", methods=["POST"])
def manager_login():
    data = request.get_json(silent=True) or {}
    payload, status = authenticate_manager(data.get("email", ""), data.get("password", ""))
    return jsonify(payload), status


@auth_bp.route("/resident/request-access", methods=["POST"])
def resident_request_access():
    data = request.get_json(silent=True) or {}
    payload, status = request_resident_access(
        name=data.get("name", ""),
        house_no=data.get("house_no") or data.get("flat_number") or "",
        email=data.get("email", ""),
        phone=data.get("phone", ""),
        auth_provider=data.get("auth_provider", "email"),
    )
    if status == 201 and payload.get("status") == "pending":
        _emit_sse({
            "type": "RESIDENT_REQUEST_CREATED",
            "name": (data.get("name") or "").strip(),
            "email": (data.get("email") or "").strip().lower(),
        })
    return jsonify(payload), status


@auth_bp.route("/resident/set-password", methods=["POST"])
def resident_set_password():
    data = request.get_json(silent=True) or {}
    payload, status = set_resident_password(data.get("email", ""), data.get("password", ""))
    return jsonify(payload), status


@auth_bp.route("/resident/login", methods=["POST"])
def resident_login():
    data = request.get_json(silent=True) or {}
    payload, status = authenticate_resident(data.get("email", ""), data.get("password", ""))
    return jsonify(payload), status


@auth_bp.route("/manager/resident-requests", methods=["GET"])
def manager_resident_requests():
    user = _extract_bearer_user()
    if not user or user.get("role") != "manager":
        return jsonify({"error": "Manager access required"}), 403
    requests_list = list_pending_resident_requests()
    return jsonify({"success": True, "requests": requests_list}), 200


@auth_bp.route("/manager/resident-requests/<int:resident_id>/approve", methods=["POST"])
def manager_approve_resident(resident_id: int):
    user = _extract_bearer_user()
    if not user or user.get("role") != "manager":
        return jsonify({"error": "Manager access required"}), 403
    payload, status = set_resident_approval_status(resident_id, "approved", user.get("name", "Manager"))
    if status == 200:
        _emit_sse({"type": "RESIDENT_APPROVAL_UPDATED", "resident_id": resident_id, "approval_status": "approved"})
    return jsonify(payload), status


@auth_bp.route("/manager/resident-requests/<int:resident_id>/reject", methods=["POST"])
def manager_reject_resident(resident_id: int):
    user = _extract_bearer_user()
    if not user or user.get("role") != "manager":
        return jsonify({"error": "Manager access required"}), 403
    payload, status = set_resident_approval_status(resident_id, "rejected", user.get("name", "Manager"))
    if status == 200:
        _emit_sse({"type": "RESIDENT_APPROVAL_UPDATED", "resident_id": resident_id, "approval_status": "rejected"})
    return jsonify(payload), status


@auth_bp.route("/me", methods=["GET"])
def get_me():
    user = _extract_bearer_user()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401
    return jsonify({"user": user}), 200
