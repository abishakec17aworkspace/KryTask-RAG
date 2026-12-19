class ContextBuilder:

    def build_context(
        self,
        documents: list
    ) -> str:

        if not documents:
            return "No relevant tasks were found."

        context_parts = []

        for index, document in enumerate(
            documents,
            start=1
        ):

            context_parts.append(
                f"""
Relevant Task {index}

Title: {document["title"]}

Content:
{document["content"]}

Similarity:
{document["similarity"]}
"""
            )

        return "\n\n".join(context_parts)