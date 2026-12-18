import os
import uuid
from starlette.responses import JSONResponse
from starlette.requests import Request

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")

async def upload_file(request: Request):
    try:
        form = await request.form()
        file = form.get("file")
        if not file:
            return JSONResponse({"error": "No file uploaded"}, status_code=400)

        filename = file.filename
        ext = os.path.splitext(filename)[1].lower()
        if not ext:
            ext = ".jpg"

        unique_name = f"{uuid.uuid4().hex[:12]}_{filename.replace(' ', '_')}"
        file_path = os.path.join(UPLOAD_DIR, unique_name)

        contents = await file.read()
        with open(file_path, "wb") as f:
            f.write(contents)

        url = f"/uploads/{unique_name}"
        return JSONResponse({"success": True, "url": url, "filename": filename})
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=500)

