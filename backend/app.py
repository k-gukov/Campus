import os
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, request
from werkzeug.exceptions import HTTPException

from api import ApiError, api
from db import close_db, init_db


def create_app(config=None):
    directory = Path(__file__).resolve().parent
    load_dotenv(directory / ".env")

    app = Flask(__name__, static_folder=None)
    app.config.from_mapping(
        DATABASE_URL=os.environ.get("DATABASE_URL"),
        CORS_ORIGINS=os.environ.get(
            "CAMPUS_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ),
    )
    if config is not None:
        app.config.update(config)
    if not app.config["DATABASE_URL"]:
        raise RuntimeError("Укажите DATABASE_URL в backend/.env.")

    app.json.ensure_ascii = False
    app.register_blueprint(api)
    app.teardown_appcontext(close_db)

    @app.errorhandler(ApiError)
    def handle_api_error(error):
        return {"error": {"code": error.code, "message": error.message}}, error.status

    @app.errorhandler(HTTPException)
    def handle_http_error(error):
        response = error.get_response()
        response.set_data(app.json.dumps({
            "error": {"code": error.name.lower().replace(" ", "_"), "message": error.description}
        }))
        response.mimetype = "application/json"
        return response

    allowed_origins = {origin.strip() for origin in app.config["CORS_ORIGINS"].split(",")}

    @app.after_request
    def allow_frontend_origin(response):
        if request.path.startswith("/api/"):
            response.vary.add("Origin")
            origin = request.headers.get("Origin")
            if origin and origin in allowed_origins:
                response.headers["Access-Control-Allow-Origin"] = origin
                if request.method == "OPTIONS":
                    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, OPTIONS"
                    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
        return response

    with app.app_context():
        init_db()

    return app
