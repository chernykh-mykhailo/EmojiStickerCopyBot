from datetime import datetime
from sqlalchemy import select
from database.models import (
    GeneratorProject,
    PublishedSticker,
    SavedPackReference,
    StickerSet,
)
from database.connection import DatabaseHelper


class StickerRepository:
    def __init__(self, db_helper: DatabaseHelper):
        self.db_helper = db_helper

    async def get_by_name(self, name: str) -> StickerSet | None:
        async with self.db_helper.session() as session:
            stmt = select(StickerSet).where(StickerSet.name == name)
            result = await session.execute(stmt)
            return result.scalar_one_or_none()

    async def create(
        self,
        name: str,
        title: str,
        creator_id: int,
        set_type: str,
        sticker_count: int = 0,
    ) -> StickerSet:
        async with self.db_helper.session() as session:
            sticker_set = StickerSet(
                name=name,
                title=title,
                creator_id=creator_id,
                set_type=set_type,
                sticker_count=sticker_count,
            )
            session.add(sticker_set)
            await session.flush()
            await session.refresh(sticker_set)
            return sticker_set

    async def increment_count(self, name: str, amount: int = 1):
        async with self.db_helper.session() as session:
            stmt = select(StickerSet).where(StickerSet.name == name)
            result = await session.execute(stmt)
            sticker_set = result.scalar_one_or_none()
            if sticker_set:
                sticker_set.sticker_count += amount
                await session.commit()

    async def get_by_creator(self, creator_id: int) -> list[StickerSet]:
        async with self.db_helper.session() as session:
            stmt = (
                select(StickerSet)
                .where(StickerSet.creator_id == creator_id)
                .order_by(StickerSet.created_at.desc())
            )
            result = await session.execute(stmt)
            return list(result.scalars().all())

    async def save_pack_reference(
        self, user_id: int, name: str, title: str, set_type: str
    ):
        async with self.db_helper.session() as session:
            reference = await session.get(SavedPackReference, (user_id, name))
            if reference:
                reference.title = title
                reference.set_type = set_type
                reference.saved_at = datetime.now()
            else:
                session.add(
                    SavedPackReference(
                        user_id=user_id, name=name, title=title, set_type=set_type
                    )
                )

    async def get_saved_pack_references(
        self, user_id: int, limit: int = 100
    ) -> list[SavedPackReference]:
        async with self.db_helper.session() as session:
            stmt = (
                select(SavedPackReference)
                .where(SavedPackReference.user_id == user_id)
                .order_by(SavedPackReference.saved_at.desc())
                .limit(limit)
            )
            result = await session.execute(stmt)
            return list(result.scalars().all())

    async def delete(self, name: str):
        async with self.db_helper.session() as session:
            stmt = select(StickerSet).where(StickerSet.name == name)
            result = await session.execute(stmt)
            sticker_set = result.scalar_one_or_none()
            if sticker_set:
                await session.delete(sticker_set)
                project = await session.get(GeneratorProject, name)
                if project:
                    await session.delete(project)
                await session.commit()

    async def save_generator_project(self, pack_name: str, creator_id: int, payload: str):
        async with self.db_helper.session() as session:
            await session.merge(GeneratorProject(
                pack_name=pack_name, creator_id=creator_id, payload=payload
            ))

    async def get_generator_project(self, pack_name: str, creator_id: int) -> str | None:
        async with self.db_helper.session() as session:
            project = await session.get(GeneratorProject, pack_name)
            return project.payload if project and project.creator_id == creator_id else None

    async def get_recent_packs(self, limit: int = 100) -> list[StickerSet]:
        async with self.db_helper.session() as session:
            stmt = (
                select(StickerSet).order_by(StickerSet.created_at.desc()).limit(limit)
            )
            result = await session.execute(stmt)
            return list(result.scalars().all())

    async def update_title(self, name: str, title: str):
        async with self.db_helper.session() as session:
            stmt = select(StickerSet).where(StickerSet.name == name)
            result = await session.execute(stmt)
            sticker_set = result.scalar_one_or_none()
            if sticker_set:
                sticker_set.title = title
                await session.commit()

    async def update_set_type(self, name: str, set_type: str):
        async with self.db_helper.session() as session:
            stmt = select(StickerSet).where(StickerSet.name == name)
            result = await session.execute(stmt)
            sticker_set = result.scalar_one_or_none()
            if sticker_set:
                sticker_set.set_type = set_type
                await session.commit()

    async def remember_published(
        self, asset: str, user_id: int, pack_name: str, sticker_uid: str
    ):
        async with self.db_helper.session() as session:
            await session.merge(PublishedSticker(
                asset=asset, user_id=user_id, pack_name=pack_name, sticker_uid=sticker_uid
            ))

    async def find_published(self, asset: str, user_id: int) -> PublishedSticker | None:
        async with self.db_helper.session() as session:
            found = await session.get(PublishedSticker, asset)
            return found if found and found.user_id == user_id else None
