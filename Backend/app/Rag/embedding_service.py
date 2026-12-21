
from functools import lru_cache
from threading import Lock
from typing import List

import numpy as np
from sentence_transformers import SentenceTransformer


class EmbeddingService:

    def __init__(
        self,
        model_name: str = "sentence-transformers/all-MiniLM-L6-v2"
    ):
        self.model_name = model_name

        # Model is not loaded during initialization
        self.model = None

        # Prevent multiple model loads at the same time
        self._model_lock = Lock()

        # all-MiniLM-L6-v2 produces 384-dimensional embeddings
        self.dimension = 384

        print("EmbeddingService initialized. Model loading is deferred.")

    def _load_model(self):

        if self.model is None:

            with self._model_lock:

                # Check again after acquiring the lock
                if self.model is None:

                    print("Loading embedding model...")

                    self.model = SentenceTransformer(
                        self.model_name,
                        device="cpu"
                    )

                    self.dimension = self.model.get_embedding_dimension()

                    print("Embedding model loaded successfully.")
                    print(f"Embedding dimensions: {self.dimension}")

        return self.model

    def generate_embedding(self, text: str) -> List[float]:

        if not text or not text.strip():
            raise ValueError("Text cannot be empty.")

        model = self._load_model()

        embedding = model.encode(
            text,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False
        )

        return embedding.astype(np.float32).tolist()

    def generate_embeddings(
        self,
        texts: List[str]
    ) -> List[List[float]]:

        if not texts:
            return []

        if any(not text or not text.strip() for text in texts):
            raise ValueError("Texts cannot contain empty values.")

        model = self._load_model()

        embeddings = model.encode(
            texts,
            convert_to_numpy=True,
            normalize_embeddings=True,
            batch_size=8,
            show_progress_bar=False
        )

        return embeddings.astype(np.float32).tolist()


@lru_cache(maxsize=1)
def get_embedding_service():

    return EmbeddingService()
