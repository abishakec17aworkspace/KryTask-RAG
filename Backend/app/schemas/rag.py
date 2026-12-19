from pydantic import BaseModel, Field
from typing import List


class RAGChatRequest(BaseModel):

    question: str = Field(
        ...,
        min_length=2,
        max_length=1000
    )

    top_k: int = Field(
        default=5,
        ge=1,
        le=10
    )


class RAGSource(BaseModel):

    task_id: str
    title: str
    content: str
    similarity: float


class RAGChatResponse(BaseModel):

    answer: str
    sources: List[RAGSource]


class RAGIndexResponse(BaseModel):

    success: bool
    indexed_count: int
    message: str