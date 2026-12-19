
from sentence_transformers import SentenceTransformer
from typing import List
import numpy as np


class EmbeddingService:

    def __init__(
        self,
        model_name: str = "sentence-transformers/all-MiniLM-L6-v2"
    ):

        print("Loading embedding model...")

        self.model = SentenceTransformer(model_name)

        self.dimension = self.model.get_embedding_dimension()

        print("Embedding model loaded successfully.")
        print(f"Embedding dimensions: {self.dimension}")

    def generate_embedding(self, text: str) -> List[float]:

        if not text or not text.strip():
            raise ValueError("Text cannot be empty.")

        embedding = self.model.encode(
            text,
            convert_to_numpy=True,
            normalize_embeddings=True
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

        embeddings = self.model.encode(
            texts,
            convert_to_numpy=True,
            normalize_embeddings=True,
            batch_size=32
        )

        return embeddings.astype(np.float32).tolist()


from functools import lru_cache


@lru_cache(maxsize=1)
def get_embedding_service():

    return EmbeddingService()