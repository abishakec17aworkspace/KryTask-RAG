import logging

from typing import List

from sqlalchemy import text
from sqlalchemy.orm import Session


logger = logging.getLogger(__name__)


class VectorStore:

    def __init__(self, db: Session):
        self.db = db

    def save_embeddings(self, records: List[dict]) -> int:

        if not records:
            logger.warning("VectorStore received no records.")
            return 0

        query = text("""
            INSERT INTO public.task_embeddings (
                task_id,
                user_id,
                content,
                embedding,
                updated_at
            )
            VALUES (
                CAST(:task_id AS UUID),
                CAST(:user_id AS UUID),
                :content,
                CAST(:embedding AS vector),
                NOW()
            )
            ON CONFLICT (task_id)
            DO UPDATE SET
                user_id = EXCLUDED.user_id,
                content = EXCLUDED.content,
                embedding = EXCLUDED.embedding,
                updated_at = NOW()
        """)

        try:
            logger.info(
                "VectorStore: inserting/updating %s records",
                len(records)
            )

            self.db.execute(query, records)
            self.db.commit()

            # Verify that records exist in the table
            count_query = text("""
                SELECT COUNT(*)
                FROM public.task_embeddings
                WHERE user_id = CAST(:user_id AS UUID)
            """)

            user_id = records[0]["user_id"]

            saved_count = self.db.execute(
                count_query,
                {"user_id": user_id}
            ).scalar_one()

            logger.info(
                "VectorStore: database now contains %s embeddings "
                "for user %s",
                saved_count,
                user_id
            )

            return len(records)

        except Exception:
            self.db.rollback()
            logger.exception("VectorStore failed to save embeddings.")
            raise