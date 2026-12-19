
from pathlib import Path
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parents[2]


class AISettings(BaseSettings):

    # Database
    database_provider: str = "supabase"

    # AI Provider
    ai_provider: str = "openai_compatible"
    ai_base_url: str = "https://api.openai.com/v1"
    ai_api_key: str = ""
    ai_chat_model: str = ""

    # Embeddings
    embedding_provider: str = "sentence_transformers"
    embedding_model: str = (
        "sentence-transformers/all-MiniLM-L6-v2"
    )
    embedding_dimension: int = 384

    # Vector database
    vector_database: str = "supabase"
    vector_table: str = "task_embeddings"

    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_ai_settings() -> AISettings:
    return AISettings()
