from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import BigInteger, DateTime, Text, func
from datetime import datetime


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    telegram_id: Mapped[int] = mapped_column(BigInteger, unique=True, index=True)
    username: Mapped[str | None] = mapped_column(nullable=True)
    full_name: Mapped[str] = mapped_column()
    language_code: Mapped[str] = mapped_column(default="uk")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class StickerSet(Base):
    __tablename__ = "sticker_sets"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True, index=True)
    title: Mapped[str] = mapped_column()
    creator_id: Mapped[int] = mapped_column(BigInteger)
    set_type: Mapped[str] = mapped_column()  # regular, custom_emoji, animated, video
    sticker_count: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class SavedPackReference(Base):
    """Public Telegram packs a user imported into the Mini App picker."""

    __tablename__ = "saved_pack_references"

    user_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    name: Mapped[str] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column()
    set_type: Mapped[str] = mapped_column()
    saved_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class GeneratorProject(Base):
    """Editable source project for a pack created by a Mini App generator."""

    __tablename__ = "generator_projects"

    pack_name: Mapped[str] = mapped_column(primary_key=True)
    creator_id: Mapped[int] = mapped_column(BigInteger, index=True)
    payload: Mapped[str] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())


class TaskStat(Base):
    """One piece of heavy work done for the Mini App"""

    __tablename__ = "task_stats"

    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column()  # e.g. "regular:video", "banner:mp4", "pack"
    user_id: Mapped[int] = mapped_column(BigInteger)
    items: Mapped[int] = mapped_column(default=1)
    queue_ms: Mapped[int] = mapped_column(default=0)
    work_ms: Mapped[int] = mapped_column(default=0)
    ok: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), index=True
    )


class PublishedSticker(Base):
    """The sticker made from one Mini App upload, to replace it from saved work"""

    __tablename__ = "published_stickers"

    asset: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger)
    pack_name: Mapped[str] = mapped_column()
    sticker_uid: Mapped[str] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
