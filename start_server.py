import os
import sys
import socket

try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
except ImportError:
    pass

# Ensure backend directory is in python path
backend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend")
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app import app
from database import init_db

def is_port_in_use(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(('127.0.0.1', port)) == 0

def find_available_port(start_port: int = 8000, max_attempts: int = 10) -> int:
    for port in range(start_port, start_port + max_attempts):
        if not is_port_in_use(port):
            return port
    return start_port

if __name__ == "__main__":
    init_db()
    preferred_port = int(os.environ.get("PORT", 8000))
    target_port = find_available_port(preferred_port)

    print("==================================================================")
    print("  SHIVAGANGA SILVERLINE – COMMUNITY CARE & MANAGEMENT SYSTEM")
    print("  3rd Cross Road, Opposite To KSIT College, Raghuvanahalli, Bengaluru – 560062")
    print("  Project Tagline: 'One Community. One Platform. Better Living.'")
    print(f"  Live Server running at: http://127.0.0.1:{target_port}")
    print("==================================================================")

    # Run threaded Flask server for maximum concurrency and SSE streaming support
    app.run(
        host="0.0.0.0",
        port=target_port,
        debug=False,
        threaded=True
    )
