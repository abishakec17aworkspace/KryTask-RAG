
from sqlalchemy.orm import Session

from app.Rag.embedding_service import get_embedding_service
from app.Rag.retriever import SemanticRetriever
from app.Rag.context_builder import ContextBuilder
from app.Rag.prompt_builder import PromptBuilder

from app.providers.gemini import GeminiProvider


class RAGPipeline:

    def __init__(self, db: Session):

        self.db = db

        # STEP 1: Initialize Embedding Service

        self.embedding_service = get_embedding_service()

        # STEP 2: Initialize Semantic Retriever

        self.retriever = SemanticRetriever(
            db=db,
            embedding_service=self.embedding_service
        )

        # STEP 3: Initialize Context Builder

        self.context_builder = ContextBuilder()

        # STEP 4: Initialize Prompt Builder

        self.prompt_builder = PromptBuilder()

        # STEP 5: Initialize Gemini LLM

        self.llm = GeminiProvider()

        print("RAG Pipeline initialized successfully.")

    def run(
        self,
        question: str,
        user_id: str,
        top_k: int = 5
    ) -> dict:

        # STEP 1: Semantic Retrieval

        retrieved_documents = self.retriever.search(
            question=question,
            user_id=user_id,
            top_k=top_k
        )

        # STEP 2: Context Building

        context = self.context_builder.build_context(
            retrieved_documents
        )

        # STEP 3: Prompt Building

        prompt = self.prompt_builder.build_prompt(
            question=question,
            context=context
        )

        # STEP 4: LLM Response Generation

        answer = self.llm.generate_response(prompt)

        # STEP 5: Return Result

        return {
            "answer": answer,
            "sources": retrieved_documents
        }
