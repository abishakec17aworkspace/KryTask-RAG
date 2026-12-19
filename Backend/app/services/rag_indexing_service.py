from sqlalchemy.orm import Session

from app.model.task import Task
from app.Rag.embedding_service import get_embedding_service

from app.Rag.document_processor import DocumentProcessor
from app.Rag.embedding_service import EmbeddingService
from app.Rag.vector_store import VectorStore


class RAGIndexingService:

    def __init__(self, db: Session):

        self.db = db

        self.document_processor = DocumentProcessor()

        self.embedding_service = get_embedding_service()

        self.vector_store = VectorStore(db)

    def index_user_tasks(
        self,
        user_id: str
    ) -> int:

        # STEP 1: Read existing tasks

        tasks = (
            self.db.query(Task)
            .filter(Task.user_id == user_id)
            .all()
        )

        if not tasks:
            return 0

        # STEP 2: Convert tasks into documents

        documents = self.document_processor.process_tasks(
            tasks
        )

        # STEP 3: Generate embeddings in a batch

        embeddings = (
            self.embedding_service.generate_embeddings(
                documents
            )
        )

        # STEP 4: Prepare vector records

        records = []

        for task, content, embedding in zip(
            tasks,
            documents,
            embeddings
        ):

            vector = (
                "["
                + ",".join(
                    str(value)
                    for value in embedding
                )
                + "]"
            )

            records.append({
                "task_id": str(task.id),
                "user_id": str(task.user_id),
                "content": content,
                "embedding": vector
            })

        # STEP 5: Store embeddings

        return self.vector_store.save_embeddings(
            records
        )