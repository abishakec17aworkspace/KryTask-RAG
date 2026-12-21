import logging

from sqlalchemy.orm import Session

from app.model.task import Task
from app.Rag.document_processor import DocumentProcessor
from app.Rag.embedding_service import get_embedding_service
from app.Rag.vector_store import VectorStore


logger = logging.getLogger(__name__)


class RAGIndexingService:

    def __init__(self, db: Session):
        self.db = db
        self.document_processor = DocumentProcessor()
        self.embedding_service = get_embedding_service()
        self.vector_store = VectorStore(db)

    def index_user_tasks(self, user_id: str) -> int:

        try:
            # STEP 1: Fetch tasks belonging to this user
            tasks = (
                self.db.query(Task)
                .filter(Task.user_id == user_id)
                .all()
            )

            logger.info(
                "RAG indexing: found %s tasks for user %s",
                len(tasks),
                user_id
            )

            if not tasks:
                logger.warning("RAG indexing stopped: no tasks found.")
                return 0

            # STEP 2: Convert tasks into documents
            documents = self.document_processor.process_tasks(tasks)

            logger.info(
                "RAG indexing: generated %s documents",
                len(documents)
            )

            if not documents:
                logger.warning("RAG indexing stopped: no documents generated.")
                return 0

            # STEP 3: Generate embeddings
            embeddings = self.embedding_service.generate_embeddings(
                documents
            )

            logger.info(
                "RAG indexing: generated %s embeddings",
                len(embeddings)
            )

            if len(documents) != len(embeddings):
                raise ValueError(
                    f"Document count ({len(documents)}) does not match "
                    f"embedding count ({len(embeddings)})."
                )

            # STEP 4: Prepare database records
            records = []

            for task, content, embedding in zip(
                tasks,
                documents,
                embeddings
            ):

                if len(embedding) != 384:
                    raise ValueError(
                        f"Task {task.id} has embedding dimension "
                        f"{len(embedding)}; expected 384."
                    )

                vector = "[" + ",".join(
                    str(float(value)) for value in embedding
                ) + "]"

                records.append({
                    "task_id": str(task.id),
                    "user_id": str(task.user_id),
                    "content": content,
                    "embedding": vector
                })

            logger.info(
                "RAG indexing: prepared %s database records",
                len(records)
            )

            # STEP 5: Save embeddings in Supabase
            saved_count = self.vector_store.save_embeddings(records)

            logger.info(
                "RAG indexing completed: %s embeddings saved",
                saved_count
            )

            return saved_count

        except Exception:
            logger.exception("RAG indexing failed.")
            self.db.rollback()
            raise