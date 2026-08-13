"""Shared pytest session setup for the backend test suite.

Remove the file-backed SQLite database used by the API flow tests before the
app's SQLAlchemy engine connects, so those tests start from a clean, isolated
schema and stay re-runnable without leftover local state.
"""

from pathlib import Path

# conftest.py is imported by pytest before any test module, i.e. before
# app.database creates the engine and the first CREATE TABLE runs.
for _stale_db in ("test_attendance.db",):
    try:
        Path(_stale_db).unlink()
    except FileNotFoundError:
        pass
