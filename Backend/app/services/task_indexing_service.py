
import logging
from functools import lru_cache

from app.core.supabase import get_supabase_client
from app.Rag.embedding_service import EmbeddingService


logger = logging.getLogger(__name__)


class TaskIndexingService:

    def __init__(self):

        self.supabase = get_supabase_client()
        self.embedding_service = EmbeddingService()

        logger.info("Task Indexing Service initialized.")

    def prepare_task_content(self, task) -> str:
        """
        Convert a SQLAlchemy Task object into searchable text.
        """

        content = f"""
Task Title: {task.title}

Description: {task.description or ""}

Category: {task.category or ""}

Priority: {task.priority or ""}

Task Date: {task.task_date or ""}
"""

        return content.strip()

    def index_task(self, task) -> dict:
        """
        Generate an embedding from an existing SQLAlchemy
        Task object and save it in Supabase.
        """

        logger.info("Indexing task: %s", task.id)

        # STEP 1: Prepare task content
        content = self.prepare_task_content(task)

        # STEP 2: Generate embedding
        embedding = self.embedding_service.generate_embedding(
            content
        )

        # STEP 3: Validate dimensions
        if len(embedding) != 384:
            raise ValueError(
                f"Expected 384 dimensions, got {len(embedding)}"
            )

        # STEP 4: Convert vector to pgvector format
        # Example: [0.12, -0.34, 0.56, ...]
        vector_string = "[" + ",".join(
            str(float(value)) for value in embedding
        ) + "]"

        # STEP 5: Prepare database record
        embedding_record = {
            "task_id": str(task.id),
            "user_id": str(task.user_id),
            "content": content,
            "embedding": vector_string
        }

        # STEP 6: Insert or update embedding
        response = (
            self.supabase
            .table("task_embeddings")
            .upsert(
                embedding_record,
                on_conflict="task_id"
            )
            .execute()
        )

        logger.info(
            "Task embedding saved successfully: %s",
            task.id
        )

        return {
            "success": True,
            "task_id": str(task.id),
            "dimensions": len(embedding),
            "message": "Task indexed successfully."
        }


@lru_cache(maxsize=1)
def get_task_indexing_service() -> TaskIndexingService:
    """
    Reuse one embedding model instance instead of
    loading the model for every task request.
    """

    return TaskIndexingService()
