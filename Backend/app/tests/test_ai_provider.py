
import asyncio

from app.providers.openai_compatible import (
    OpenAICompatibleProvider
)


async def main():

    print("\nConnecting to AI provider...")

    ai = OpenAICompatibleProvider()

    answer = await ai.generate(
        system_prompt=(
            "You are a helpful AI assistant."
        ),
        user_prompt=(
            "Explain RAG in simple terms "
            "using three sentences."
        ),
    )

    print("\n========== AI RESPONSE ==========")

    print(answer)

    print("\n========== TEST COMPLETED ==========")


if __name__ == "__main__":
    asyncio.run(main())
