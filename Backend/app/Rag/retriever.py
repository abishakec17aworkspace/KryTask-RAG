from sqlalchemy import text
from sqlalchemy.orm import Session

from app.Rag.embedding_service import EmbeddingService


class SemanticRetriever:

    def __init__(
        self,
        db: Session,
        embedding_service: EmbeddingService
    ):

        self.db = db
        self.embedding_service = embedding_service

    def search(
        self,
        question: str,
        user_id: str,
        top_k: int = 5
    ):

        query_embedding = (
            self.embedding_service.generate_embedding(
                question
            )
        )

        vector = (
            "["
            + ",".join(
                str(value)
                for value in query_embedding
            )
            + "]"
        )

        query = text("""
            SELECT
                te.task_id,
                t.title,
                te.content,

                1 - (
                    te.embedding <=> CAST(:embedding AS vector)
                ) AS similarity

            FROM public.task_embeddings te

            INNER JOIN public.tasks t
                ON t.id = te.task_id

            WHERE te.user_id = CAST(:user_id AS UUID)
              AND t.user_id = CAST(:user_id AS UUID)

            ORDER BY
                te.embedding <=> CAST(:embedding AS vector)

            LIMIT :top_k
        """)

        results = self.db.execute(
            query,
            {
                "embedding": vector,
                "user_id": user_id,
                "top_k": top_k
            }
        ).mappings().all()

        return [
            {
                "task_id": str(item["task_id"]),
                "title": item["title"],
                "content": item["content"],
                "similarity": round(
                    float(item["similarity"]),
                    4
                )
            }
            for item in results
        ]