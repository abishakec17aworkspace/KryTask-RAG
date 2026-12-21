
class ContextBuilder:

    def build_context(self, documents: list) -> str:

        if not documents:
            return "No relevant tasks were found in the database."

        context_parts = []

        for index, document in enumerate(
            documents,
            start=1
        ):

            task_context = f"""
TASK {index}

Task ID: {document["task_id"]}

Title: {document["title"]}

Task Information:
{document["content"]}

Similarity Score:
{document["similarity"]}
"""

            context_parts.append(task_context.strip())

        return "\n\n".join(context_parts)
