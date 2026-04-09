import json
import os
import re

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from openai import OpenAI

app = FastAPI()


def _split_sentences(text: str) -> list[str]:
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    return [s.strip() for s in sentences if s.strip()]


def _build_mock_summary(text: str, length: str, word_count: int) -> dict:
    sentences = _split_sentences(text)
    target_counts = {"short": 2, "medium": 4, "long": 6}
    target = target_counts.get(length, target_counts["medium"])

    if sentences:
        summary = " ".join(sentences[:target])
    else:
        words = text.split()
        summary = " ".join(words[: min(len(words), target * 12)])

    key_points = sentences[: min(5, max(3, len(sentences)))] if sentences else [summary]
    return {
        "summary": summary,
        "word_count": word_count,
        "key_points": key_points[:5] if key_points else [summary],
        "sentiment": "neutral",
        "tone": "informative",
        "action_items": key_points[:3] if key_points else [summary],
        "risks": ["No explicit risks identified."] if sentences else [summary]
    }


@app.post("/api/summarize")
async def summarize(payload: dict):
    load_dotenv(override=True)
    api_key = os.getenv("OPENAI_API_KEY")
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    demo_mode = os.getenv("DEMO_MODE", "0") == "1"
    auto_demo_on_quota = os.getenv("AUTO_DEMO_ON_QUOTA", "1") == "1"
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="Missing OPENAI_API_KEY. Add it to your .env file before using the app."
        )

    client = OpenAI(api_key=api_key)
    if not hasattr(client, "responses"):
        raise HTTPException(
            status_code=500,
            detail="OpenAI Python SDK is too old for Responses API. Upgrade with: pip install --upgrade openai"
        )
    text = payload.get("text")
    length = payload.get("length", "medium")
    focus = payload.get("focus", "general")
    max_points = payload.get("max_points", 5)

    if not isinstance(text, str) or not text.strip():
        raise HTTPException(status_code=400, detail="Please provide text to summarize.")

    trimmed_text = text.strip()
    input_word_count = len([word for word in trimmed_text.split() if word])
    if demo_mode:
        return _build_mock_summary(trimmed_text, length, input_word_count)

    length_instructions = {
        "short": "Write a concise summary in 1-2 sentences.",
        "medium": "Write a balanced summary in 3-4 sentences.",
        "long": "Write a detailed summary in 5-6 sentences."
    }
    focus_instructions = {
        "general": "Keep the tone neutral and suitable for a broad audience.",
        "business": "Emphasize outcomes, metrics, and business impact.",
        "technical": "Emphasize technical details, systems, and implementation specifics."
    }

    try:
        response = client.responses.create(
            model=model,
            input=[
                {
                    "role": "system",
                    "content": "You summarize user-provided text and return valid JSON that matches the schema exactly."
                },
                {
                    "role": "user",
                    "content": (
                        "Summarize the following text.\n"
                        f"{length_instructions.get(length, length_instructions['medium'])}\n"
                        f"Return {max_points} key points.\n"
                        f"{focus_instructions.get(focus, focus_instructions['general'])}\n"
                        "Also provide sentiment (positive/neutral/negative), tone, action items, and risks.\n\n"
                        f"Text:\n{trimmed_text}"
                    )
                }
            ],
            text={
                "format": {
                    "type": "json_schema",
                    "name": "summary_payload",
                    "strict": True,
                    "schema": {
                        "type": "object",
                        "additionalProperties": False,
                        "properties": {
                            "summary": {"type": "string"},
                            "word_count": {"type": "integer"},
                            "key_points": {
                                "type": "array",
                                "items": {"type": "string"}
                            },
                            "sentiment": {"type": "string"},
                            "tone": {"type": "string"},
                            "action_items": {
                                "type": "array",
                                "items": {"type": "string"}
                            },
                            "risks": {
                                "type": "array",
                                "items": {"type": "string"}
                            }
                        },
                        "required": [
                            "summary",
                            "word_count",
                            "key_points",
                            "sentiment",
                            "tone",
                            "action_items",
                            "risks"
                        ]
                    }
                }
            }
        )

        output_text = response.output_text
        if not output_text:
            for item in response.output or []:
                for part in getattr(item, "content", []) or []:
                    if getattr(part, "type", "") == "output_text":
                        output_text = getattr(part, "text", None)
                        break
                if output_text:
                    break

        if not output_text:
            raise ValueError("No text output returned by the model.")

        output = json.loads(output_text)
        output["word_count"] = input_word_count
        return output
    except HTTPException:
        raise
    except Exception as error:
        if auto_demo_on_quota and (
            getattr(error, "status", None) == 429
            or "insufficient_quota" in str(error).lower()
        ):
            return _build_mock_summary(trimmed_text, length, input_word_count)
        message = (
            "The OpenAI API key was rejected. Double-check OPENAI_API_KEY in your .env file."
            if getattr(error, "status", None) == 401
            else "Something went wrong while generating the summary."
        )
        raise HTTPException(status_code=500, detail=f"{message} ({error})")


@app.get("/")
async def root():
    return FileResponse(os.path.join("public", "index.html"))


app.mount("/", StaticFiles(directory="public", html=True), name="static")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "3000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
