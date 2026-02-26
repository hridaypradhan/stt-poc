# app/__init__.py
import os
from flask import Flask, render_template
from flask_socketio import SocketIO
from dotenv import load_dotenv

socketio = SocketIO(cors_allowed_origins="*")

def create_app():
    load_dotenv()

    app = Flask(__name__, static_folder="static", template_folder="templates")
    # Keep a separate secret; do NOT use your API key here
    app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", "dev-secret")
    # Optional: limit upload size (e.g., 25 MB)
    app.config["MAX_CONTENT_LENGTH"] = 25 * 1024 * 1024

    # STT (batch) blueprint
    from .stt_api import stt_bp
    app.register_blueprint(stt_bp)

    @app.route("/")
    def index():
        return render_template("index.html")

    @app.route("/favicon.ico")
    def favicon():
        return ("", 204)

    socketio.init_app(app)
    return app
