import os
import json
import logging
import urllib.request
import urllib.error

from functools import lru_cache
from typing import List

from sentence_transformers import SentenceTransformer

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.model.task import Task


logger = logging.getLogger(__name__)


class RAGService:

    def __init__(self):

        self.model_name = "sentence-transformers/all-MiniLM-L6-v2"

        self.embedding_model = SentenceTransformer(
            self.model_name
        )

        self.embedding_dimension = (
            self.embedding_model.get_embedding_dimension()
        )

        if self.embedding_dimension != 384:
            raise ValueError(
                "Expected embedding dimension 384"
            )

    # -----------------------------------------
    # 1. Generate Embedding
    # -----------------------------------------

    def generate_embedding(self, content: str) -> List[float]:

        if not content or not content.strip():
            raise ValueError("Content cannot be empty")

        embedding = self.embedding_model.encode(
            content,
            convert_to_numpy=True,
            normalize_embeddings=True
        )

        return embedding.astype(float).tolist()

    # -----------------------------------------
    # 2. Prepare Task Content
    # -----------------------------------------

    def prepare_task_content(self, task: Task) -> str:

        return f"""
Task Title: {task.title}

Description: {task.description or "No description"}

Category: {task.category or "Not specified"}

Priority: {task.priority}

Status: {task.status}

Task Date: {task.task_date}

Start Time: {task.start_time or "Not specified"}

End Time: {task.end_time or "Not specified"}
""".strip()

    # -----------------------------------------
    # 3. Index Tasks
    # -----------------------------------------

    def index_tasks(
        self,
        db: Session,
        user_id: str
    ) -> int:

        tasks = (
            db.query(Task)
            .filter(Task.user_id == user_id)
            .all()
        )

        if not tasks:
            return 0

        records = []

        for task in tasks:

            content = self.prepare_task_content(task)

            embedding = self.generate_embedding(content)

            vector_string = (
                "["
                + ",".join(str(value) for value in embedding)
                + "]"
            )

            records.append({
                "task_id": str(task.id),
                "user_id": str(task.user_id),
                "content": content,
                "embedding": vector_string
            })

        # Store embeddings in the separate table.
        # Existing task records are not modified.

        statement = text("""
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

            db.execute(statement, records)
            db.commit()

        except Exception:

            db.rollback()
            raise

        return len(records)

    # -----------------------------------------
    # 4. Semantic Retrieval
    # -----------------------------------------

    def retrieve_tasks(
        self,
        db: Session,
        user_id: str,
        question: str,
        top_k: int = 5
    ):

        query_embedding = self.generate_embedding(
            question
        )

        vector_string = (
            "["
            + ",".join(
                str(value)
                for value in query_embedding
            )
            + "]"
        )

        statement = text("""
            SELECT
                task_id,
                content,
                1 - (
                    embedding <=> CAST(:embedding AS vector)
                ) AS similarity

            FROM public.task_embeddings

            WHERE user_id = CAST(:user_id AS UUID)

            ORDER BY
                embedding <=> CAST(:embedding AS vector)

            LIMIT :top_k
        """)

        results = db.execute(
            statement,
            {
                "embedding": vector_string,
                "user_id": user_id,
                "top_k": top_k
            }
        ).mappings().all()

        sources = []

        for result in results:

            task = (
                db.query(Task)
                .filter(
                    Task.id == result["task_id"],
                    Task.user_id == user_id
                )
                .first()
            )

            if task is None:
                continue

            sources.append({
                "task_id": str(task.id),
                "title": task.title,
                "content": result["content"],
                "similarity": round(
                    float(result["similarity"]),
                    4
                )
            })

        return sources

    # -----------------------------------------
    # 5. Generate Gemini Response
    # -----------------------------------------

    def generate_answer(
        self,
        question: str,
        sources: list
    ) -> str:

        api_key = os.getenv("GEMINI_API_KEY")

        if not api_key:
            raise RuntimeError(
                "GEMINI_API_KEY is not configured"
            )

        context = "\n\n".join(
            [
                f"Task {index + 1}:\n{source['content']}"
                for index, source in enumerate(sources)
            ]
        )

        if not context:
            context = "No relevant tasks were found."

        prompt = f"""
You are the AI assistant for a task management application.

Answer the user's question using the task information provided below.

Rules:
1. Use the provided task information.
2. Do not invent task details.
3. If the information is insufficient, say so.
4. Give clear and concise answers.

TASK INFORMATION:

{context}

USER QUESTION:

{question}

ANSWER:
"""

        url = (
            "https://generativelanguage.googleapis.com/"
            "v1beta/models/gemini-2.5-flash:generateContent"
            f"?key={api_key}"
        )

        payload = {
            "contents": [
                {
                    "parts": [
                        {
                            "text": prompt
                        }
                    ]
                }
            ]
        }

        request = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json"
            },
            method="POST"
        )

        try:

            with urllib.request.urlopen(
                request,
                timeout=60
            ) as response:

                result = json.loads(
                    response.read().decode("utf-8")
                )

            return (
                result["candidates"][0]
                ["content"]["parts"][0]["text"]
            )

        except urllib.error.HTTPError as error:

            error_body = error.read().decode(
                "utf-8",
                errors="replace"
            )

            logger.error(
                "Gemini API error: %s",
                error_body
            )

            raise RuntimeError(
                "Gemini response generation failed"
            ) from error

        except (
            urllib.error.URLError,
            KeyError,
            IndexError,
            ValueError
        ) as error:

            logger.exception(
                "RAG answer generation failed"
            )

            raise RuntimeError(
                "Unable to generate an AI response"
            ) from error


@lru_cache(maxsize=1)
def get_rag_service() -> RAGService:

    return RAGService()