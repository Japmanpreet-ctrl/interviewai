"""Authenticated OpenRouter gateway used by the Node API."""

from __future__ import annotations

import asyncio
import hmac
import os
from typing import Literal

import httpx
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field

load_dotenv()
app = FastAPI(title="InterviewAI AI Service", version="1.0.0")


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=40000)


class ChatRequest(BaseModel):
    model: str = Field(default="deepseek/deepseek-chat", min_length=1, max_length=120)
    messages: list[ChatMessage] = Field(min_length=1, max_length=40)
    max_tokens: int = Field(default=2200, ge=1, le=4096)
    temperature: float | None = Field(default=None, ge=0, le=2)


def require_service_token(authorization: str | None = Header(default=None)) -> None:
    expected = os.getenv("AI_SERVICE_TOKEN", "")
    supplied = authorization.removeprefix("Bearer ") if authorization else ""
    if not expected or not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")


@app.get("/healthz")
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/v1/chat/completions", dependencies=[Depends(require_service_token)])
async def chat_completions(request: ChatRequest) -> dict[str, str]:
    api_key = os.getenv("OPENROUTER_API_KEY", "")
    if not api_key:
        raise HTTPException(status_code=503, detail="AI provider is not configured")

    endpoint = os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1/chat/completions")
    timeout = max(1.0, float(os.getenv("AI_REQUEST_TIMEOUT_SECONDS", "25")))
    max_retries = max(0, min(4, int(os.getenv("AI_MAX_RETRIES", "2"))))
    backoff = max(0.0, min(5.0, float(os.getenv("AI_RETRY_BACKOFF_SECONDS", "0.5"))))
    payload: dict[str, object] = {
        "model": request.model,
        "messages": [message.model_dump() for message in request.messages],
        "max_tokens": request.max_tokens,
    }
    if request.temperature is not None:
        payload["temperature"] = request.temperature

    last_status = 502
    for attempt in range(max_retries + 1):
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                response = await client.post(
                    endpoint,
                    json=payload,
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                )
            if response.status_code in {429, 500, 502, 503, 504} and attempt < max_retries:
                await asyncio.sleep(backoff * (2**attempt))
                continue
            response.raise_for_status()
            content = response.json().get("choices", [{}])[0].get("message", {}).get("content")
            if not isinstance(content, str) or not content.strip():
                raise HTTPException(
                    status_code=502, detail="AI provider returned an empty response"
                )
            return {"content": content}
        except httpx.TimeoutException as error:
            last_status = 504
            if attempt >= max_retries:
                raise HTTPException(
                    status_code=504, detail="AI provider request timed out"
                ) from error
        except httpx.HTTPStatusError as error:
            if error.response.status_code not in {429, 500, 502, 503, 504}:
                raise HTTPException(
                    status_code=502, detail="AI provider rejected the request"
                ) from error
            last_status = 502
            if attempt >= max_retries:
                raise HTTPException(status_code=502, detail="AI provider request failed") from error
        except httpx.HTTPError as error:
            last_status = 502
            if attempt >= max_retries:
                raise HTTPException(
                    status_code=last_status, detail="AI provider is unavailable"
                ) from error
        await asyncio.sleep(backoff * (2**attempt))

    raise HTTPException(status_code=last_status, detail="AI provider is unavailable")
