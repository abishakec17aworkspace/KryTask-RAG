
import httpx

from app.core.ai_config import get_ai_settings


class OpenAICompatibleProvider:

    def __init__(self):

        self.settings = get_ai_settings()

        if not self.settings.ai_api_key:
            raise ValueError(
                "AI_API_KEY is missing in .env"
            )

        if not self.settings.ai_chat_model:
            raise ValueError(
                "AI_CHAT_MODEL is missing in .env"
            )

        self.base_url = (
            self.settings.ai_base_url.rstrip("/")
        )

        self.api_key = self.settings.ai_api_key

        self.model = self.settings.ai_chat_model

    async def generate(
        self,
        system_prompt: str,
        user_prompt: str,
    ) -> str:

        url = f"{self.base_url}/chat/completions"

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

        payload = {
            "model": self.model,
            "messages": [
                {
                    "role": "system",
                    "content": system_prompt,
                },
                {
                    "role": "user",
                    "content": user_prompt,
                },
            ],
            "temperature": 0.3,
        }

        async with httpx.AsyncClient(
            timeout=90.0
        ) as client:

            response = await client.post(
                url,
                headers=headers,
                json=payload,
            )

            response.raise_for_status()

            result = response.json()

            answer = (
                result["choices"][0]["message"]["content"]
            )

            if not answer:
                raise ValueError(
                    "AI provider returned an empty response"
                )

            return answer
