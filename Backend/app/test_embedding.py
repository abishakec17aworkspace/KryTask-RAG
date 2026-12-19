from app.Rag.embedding_service import EmbeddingService


def main():

    embedding_service = EmbeddingService()

    task_text = """
    Learn Machine Learning.
    Study Python libraries and practice
    building machine learning models.
    """

    embedding = embedding_service.generate_embedding(task_text)

    print("\n========== EMBEDDING TEST ==========")

    print("Vector dimensions:", len(embedding))

    print("First 10 values:", embedding[:10])

    print("\nEmbedding generated successfully!")


if __name__ == "__main__":
    main()
