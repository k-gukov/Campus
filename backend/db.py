from pathlib import Path

import psycopg
from flask import current_app, g
from psycopg.rows import dict_row


def get_db():
    if "db" not in g:
        g.db = psycopg.connect(
            current_app.config["DATABASE_URL"],
            autocommit=True,
            connect_timeout=5,
            row_factory=dict_row,
        )
    return g.db


def close_db(_error):
    database = g.pop("db", None)
    if database is not None:
        database.close()


def init_db():
    directory = Path(__file__).resolve().parent
    database = get_db()
    with database.transaction():
        database.execute("SELECT pg_advisory_xact_lock(hashtext('campus_space:bootstrap'))")
        database.execute((directory / "schema.sql").read_text(encoding="utf-8"))
        database.execute((directory / "seed.sql").read_text(encoding="utf-8"))
