
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user

from app.schemas.rag import (
    RAGChatRequest,
    RAGChatResponse,
    RAGIndexResponse
)

from app.services.rag_indexing_service import (
    RAGIndexingService
)

from app.Rag.rag_pipeline import RAGPipeline


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/rag",
    tags=["RAG"]
)


# ======================================
# INDEX EXISTING USER TASKS
# ======================================

@router.post(
    "/index-tasks",
    response_model=RAGIndexResponse
)
def index_tasks(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    try:

        indexing_service = RAGIndexingService(db)

        count = indexing_service.index_user_tasks(
            user_id=str(current_user.id)
        )

        return RAGIndexResponse(
            success=True,
            indexed_count=count,
            message="Task indexing completed successfully."
        )

    except Exception as error:

        logger.exception("RAG indexing error")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to index tasks."
        ) from error


# ======================================
# RAG CHAT
# ======================================

@router.post(
    "/chat",
    response_model=RAGChatResponse
)
def rag_chat(
    request: RAGChatRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    try:

        # STEP 1: Initialize RAG Pipeline

        pipeline = RAGPipeline(db)

        # STEP 2: Execute RAG Pipeline

        result = pipeline.run(
            question=request.question,
            user_id=str(current_user.id),
            top_k=request.top_k
        )

        # STEP 3: Return Generated Answer

        return RAGChatResponse(
            answer=result["answer"],
            sources=result["sources"]
        )

    except HTTPException:
        raise

    except Exception as error:

        logger.exception("RAG pipeline error")

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to process RAG request."
        ) from error
