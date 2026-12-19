
import os
import json
import urllib.request
import urllib.error

from dotenv import load_dotenv

# Load backend environment variables
load_dotenv()


class GeminiProvider:

    def __init__(self):

        self.api_key = os.getenv("GEMINI_API_KEY")

        if not self.api_key:
            raise RuntimeError(
                "GEMINI_API_KEY is missing from backend .env"
            )

        self.model = os.getenv(
            "GEMINI_MODEL",
            "gemini-2.5-flash"
        )

        print("Gemini provider initialized successfully.")
        print(f"Gemini model: {self.model}")

    def generate_response(self, prompt: str) -> str:

        url = (
            "https://generativelanguage.googleapis.com/"
            f"v1beta/models/{self.model}:generateContent"
            f"?key={self.api_key}"
        )

        payload = {
            "contents": [
                {
                    "parts": [
                        {
                            "text": prompt
                        }
                    ]
                }
            ],
            "generationConfig": {
                "temperature": 0.3,
                "maxOutputTokens": 2048
            }
        }

        request = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json"
            },
            method="POST"
        )

        try:

            with urllib.request.urlopen(
                request,
                timeout=60
            ) as response:

                result = json.loads(
                    response.read().decode("utf-8")
                )

            candidates = result.get("candidates", [])

            if not candidates:
                raise RuntimeError(
                    "Gemini returned no response candidates."
                )

            content = candidates[0].get("content", {})
            parts = content.get("parts", [])

            answer = "".join(
                part.get("text", "")
                for part in parts
            ).strip()

            if not answer:
                raise RuntimeError(
                    "Gemini returned an empty response."
                )

            return answer

        except urllib.error.HTTPError as error:

            details = error.read().decode(
                "utf-8",
                errors="replace"
            )

            raise RuntimeError(
                f"Gemini API error ({error.code}): {details}"
            ) from error

        except urllib.error.URLError as error:

            raise RuntimeError(
                f"Unable to connect to Gemini API: {error.reason}"
            ) from error

        except (KeyError, IndexError, ValueError) as error:

            raise RuntimeError(
                f"Invalid Gemini API response: {error}"
            ) from error
