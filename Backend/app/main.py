from fastapi import FastAPI
from app.api.auth import router as auth_router
from app.api.tasks import router as tasks_router
from app.api.bulk_tasks import router as bulk_tasks_router
from app.api.rag import router as rag_router

app = FastAPI(
    title="TASKMASTER API",
    description="Task Management and RAG Backend",
    version="1.0.0"
)

app.include_router(auth_router)
app.include_router(tasks_router)
app.include_router(bulk_tasks_router)
app.include_router(rag_router)


@app.get("/")
def home():
    return {"message": "Welcome to TASKMASTER API"}


@app.get("/health")
def health():
    return {"status": "Healthy"}