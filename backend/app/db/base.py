"""
EmpowerX Backend — SQLAlchemy Declarative Base.

Central metadata registry for all ORM models. Every model module imports
`Base` from here so Alembic can auto-discover tables.
"""

from sqlalchemy.orm import DeclarativeBase, MappedAsDataclass


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""

    pass
