from sqlalchemy import text
from sqlalchemy.orm import Session
from typing import List


class VectorStore:

    def __init__(self, db: Session):

        self.db = db

    def save_embeddings(
        self,
        records: List[dict]
    ) -> int:

        if not records:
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

            self.db.execute(query, records)
            self.db.commit()

            return len(records)

        except Exception:

            self.db.rollback()
            raise