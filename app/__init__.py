"""
app/__init__.py
---------------
Flask application factory.
Creates and configures the Flask app instance.
"""

import logging

from flask import Flask


def create_app() -> Flask:
    """Create and configure the Flask application."""
    app = Flask(
        __name__,
        template_folder="../templates",
        static_folder="../static",
    )

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    )

    # Register blueprints
    from .routes import bp
    app.register_blueprint(bp)

    return app
