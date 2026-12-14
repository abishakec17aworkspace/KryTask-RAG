
from datetime import date, time, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, ConfigDict


class TaskCreate(BaseModel):

    title: str = Field(
        min_length=1,
        max_length=200
    )

    description: str | None = None

    task_date: date

    start_time: time | None = None
    end_time: time | None = None

    priority: Literal[
        "low",
        "medium",
        "high",
        "urgent"
    ] = "medium"

    category: str | None = Field(
        default=None,
        max_length=50
    )


class TaskUpdate(BaseModel):

    title: str | None = Field(
        default=None,
        min_length=1,
        max_length=200
    )

    description: str | None = None

    task_date: date | None = None

    start_time: time | None = None
    end_time: time | None = None

    priority: Literal[
        "low",
        "medium",
        "high",
        "urgent"
    ] | None = None

    category: str | None = Field(
        default=None,
        max_length=50
    )

    status: Literal[
        "pending",
        "completed",
        "failed"
    ] | None = None


class TaskResponse(BaseModel):

    id: UUID
    user_id: UUID

    title: str
    description: str | None

    task_date: date

    start_time: time | None
    end_time: time | None

    priority: str
    category: str | None
    status: str

    completed_at: datetime | None = None

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(
        from_attributes=True
    )
