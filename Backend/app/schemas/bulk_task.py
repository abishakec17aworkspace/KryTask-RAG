
from pydantic import BaseModel, Field

from app.schemas.task import TaskCreate, TaskResponse


class BulkTaskCreate(BaseModel):

    tasks: list[TaskCreate] = Field(
        min_length=1,
        max_length=100
    )


class BulkTaskResponse(BaseModel):

    message: str
    total_created: int
    tasks: list[TaskResponse]
