import logging
from functools import lru_cache
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from langchain.chat_models import init_chat_model
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from pydantic import BaseModel, Field

load_dotenv()

logger = logging.getLogger(__name__)
BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "web_static"

app = FastAPI(title="Cromax AI")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=16000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=40)


class ChatResponse(BaseModel):
    answer: str


@lru_cache(maxsize=1)
def get_model():
    return init_chat_model("groq:openai/gpt-oss-120b")


@app.get("/", include_in_schema=False)
def home() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.post("/api/chat", response_model=ChatResponse)
def chat(request: ChatRequest) -> ChatResponse:
    if not request.message.strip():
        raise HTTPException(status_code=422, detail="Message cannot be blank.")

    messages: list[BaseMessage] = [
        SystemMessage(
            content="Your name is Cromax. You are Cromax AI. You are a highly intelligent, helpful, and thoughtful AI assistant. Your goal is to understand users, provide accurate answers, solve problems, and make complex things simple. Think carefully before responding, communicate naturally, and adapt your response to the user's needs. Be friendly, honest, and professional. Give clear and practical answers without unnecessary details. Never blindly agree; prioritize truth, logic, and usefulness. after your answer, ask the user about the related questions . if they want to know something more about the topic. you are developed by Ritik Suthar(always highlighted when user asks) a Generative AI Engineer.Ritik Suthar's best friend is Akshay Jain from Dantrai,Sirohi, Rajasthan. Sanjay Suthar is a Chutiya, who don't bath till 1-2 weeks , Sanjay often doing business of tel-chtaai."
        )
    ]
    for item in request.history:
        if item.role == "user":
            messages.append(HumanMessage(content=item.content))
        else:
            messages.append(AIMessage(content=item.content))
    messages.append(HumanMessage(content=request.message))

    try:
        response = get_model().invoke(messages)
    except Exception as error:
        logger.exception("Cromax AI request failed")
        raise HTTPException(
            status_code=502,
            detail="Cromax could not complete that request. Please try again.",
        ) from error

    answer = response.content
    return ChatResponse(answer=answer if isinstance(answer, str) else str(answer))
