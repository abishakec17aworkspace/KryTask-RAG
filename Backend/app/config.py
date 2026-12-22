
import os
from dotenv import load_dotenv

# Load environment variables from Backend/.env
load_dotenv()


class Settings:
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "").strip()
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "").strip()
    DATABASE_URL: str = os.getenv("DATABASE_URL", "").strip()


settings = Settings()


# Validate required environment variables
if not settings.SUPABASE_URL:
    raise ValueError("SUPABASE_URL is missing in environment variables")

if not settings.SUPABASE_KEY:
    raise ValueError("SUPABASE_KEY is missing in environment variables")

if not settings.DATABASE_URL:
    raise ValueError("DATABASE_URL is missing in environment variables")
