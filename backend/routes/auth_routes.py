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
    verify_google_id_token,
    set_resident_password,
    list_pending_resident_requests,
    set_resident_approval_status,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _extract_bearer_user():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header.startswith("Bearer ") else ""
    return get_user_from_token(token)


@auth_bp.route("/config", methods=["GET"])
def get_auth_config():
    return jsonify({
        "google_client_id": os.environ.get("GOOGLE_CLIENT_ID", "").strip(),
    })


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
        house_no=data.get("house_no", ""),
        email=data.get("email", ""),
        phone=data.get("phone", ""),
        auth_provider=data.get("auth_provider", "email"),
    )
    return jsonify(payload), status


@auth_bp.route("/resident/google-signup", methods=["POST"])
def resident_google_signup():
    data = request.get_json(silent=True) or {}
    id_token = data.get("id_token") or data.get("credential") or ""
    profile, err_response = verify_google_id_token(id_token)
    if err_response:
        payload, status = err_response
        return jsonify(payload), status

    payload, status = request_resident_access(
        name=profile["name"],
        house_no=data.get("house_no", ""),
        email=profile["email"],
        phone=data.get("phone", ""),
        auth_provider="google",
    )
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
    return jsonify(payload), status


@auth_bp.route("/manager/resident-requests/<int:resident_id>/reject", methods=["POST"])
def manager_reject_resident(resident_id: int):
    user = _extract_bearer_user()
    if not user or user.get("role") != "manager":
        return jsonify({"error": "Manager access required"}), 403
    payload, status = set_resident_approval_status(resident_id, "rejected", user.get("name", "Manager"))
    return jsonify(payload), status


@auth_bp.route("/me", methods=["GET"])
def get_me():
    user = _extract_bearer_user()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401
    return jsonify({"user": user}), 200
