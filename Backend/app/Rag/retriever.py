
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

        # STEP 1: Generate question embedding

        query_embedding = self.embedding_service.generate_embedding(
            question
        )

        if len(query_embedding) != 384:
            raise ValueError(
                "Question embedding must contain 384 dimensions."
            )

        vector = (
            "["
            + ",".join(
                str(float(value))
                for value in query_embedding
            )
            + "]"
        )

        # STEP 2: Semantic search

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

        # STEP 3: Execute query

        results = self.db.execute(
            query,
            {
                "embedding": vector,
                "user_id": user_id,
                "top_k": max(1, min(top_k, 20))
            }
        ).mappings().all()

        # STEP 4: Return retrieved documents

        retrieved_documents = []

        for item in results:

            retrieved_documents.append({
                "task_id": str(item["task_id"]),
                "title": item["title"],
                "content": item["content"],
                "similarity": round(
                    float(item["similarity"]),
                    4
                )
            })

        print(
            f"Retrieved {len(retrieved_documents)} relevant tasks."
        )

        return retrieved_documents
