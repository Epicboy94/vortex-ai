from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List, Literal
import hmac
import os
from groq import Groq
from dotenv import load_dotenv

load_dotenv("../.env.local")
load_dotenv(".env")

app = FastAPI(title="VORTEX AI Coach API", version="1.1.0")

site_url = os.getenv("NEXT_PUBLIC_SITE_URL", "").strip()
origins = ["http://localhost:3000"]
if site_url:
    origins.append(site_url)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"^https://[a-zA-Z0-9-]+\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type", "Authorization", "X-Coach-Secret"],
)

groq_client = Groq(api_key=os.getenv("GROQ_API_KEY"))
SHARED_SECRET = os.getenv("PYTHON_COACH_SECRET", "")


class FoodItem(BaseModel):
    description: str = Field(..., max_length=120)
    calories: float = Field(..., ge=0, le=5000)


class UserProfile(BaseModel):
    bmi: Optional[float] = Field(None, ge=10, le=80)
    weight: Optional[float] = Field(None, ge=25, le=350)
    height: Optional[int] = Field(None, ge=90, le=260)
    age: Optional[int] = Field(None, ge=13, le=110)
    gender: Optional[Literal["male", "female"]] = None
    activity_level: Optional[str] = Field(None, max_length=32)
    tdee: Optional[float] = Field(None, ge=1000, le=6000)
    fitness_goal: Optional[str] = Field(None, max_length=32)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=1500)


class CoachRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1500)
    profile: Optional[UserProfile] = None
    todayFood: Optional[List[FoodItem]] = Field(default_factory=list, max_length=30)
    history: Optional[List[ChatMessage]] = Field(default_factory=list, max_length=10)


class CoachResponse(BaseModel):
    reply: str


def format_food_list(items: List[FoodItem]) -> str:
    if not items:
        return "Nothing logged yet"
    return ", ".join(f"{item.description} ({item.calories} kcal)" for item in items)


def build_prompt(profile: Optional[UserProfile], food_summary: str) -> str:
    p = profile or UserProfile()
    goal = "MAINTAIN HEALTH"
    if p.fitness_goal == "lose_weight":
        goal = "LOSE WEIGHT (caloric deficit)"
    elif p.fitness_goal == "build_muscle":
        goal = "BUILD MUSCLE (caloric surplus)"

    return f"""You are VORTEX - an elite AI fitness coach. You are direct, encouraging, and grounded in sports science.

RULES:
- Start with one bold takeaway line: **Takeaway**
- Follow with 4-8 concise, actionable bullet points starting with "- "
- Include exact numbers (calories, grams, sets, reps, rest times)
- Never output HTML tags or scripts
- If asked about medical conditions or injuries, recommend consulting a physician

USER DATA:
- BMI: {p.bmi or 'Unknown'}
- Weight: {p.weight or 'Unknown'}kg
- Height: {p.height or 'Unknown'}cm
- Age: {p.age or 'Unknown'}
- Gender: {p.gender or 'Unknown'}
- Activity Level: {p.activity_level or 'Unknown'}
- Daily Calorie Target (TDEE): {p.tdee or 'Unknown'} kcal
- Fitness Goal: {goal}

TODAY'S FOOD LOG: {food_summary}"""


@app.get("/")
def health():
    return {"status": "ok"}


@app.post("/api/ai/coach", response_model=CoachResponse)
async def coach(
    req: CoachRequest,
    x_coach_secret: Optional[str] = Header(default=None),
):
    if SHARED_SECRET:
        if not x_coach_secret or not hmac.compare_digest(x_coach_secret, SHARED_SECRET):
            raise HTTPException(status_code=401, detail="Unauthorized")

    try:
        food_summary = format_food_list(req.todayFood or [])
        messages = [{"role": "system", "content": build_prompt(req.profile, food_summary)}]

        for msg in (req.history or [])[-10:]:
            messages.append({"role": msg.role, "content": msg.content})
        messages.append({"role": "user", "content": req.message})

        completion = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=messages,
            temperature=0.6,
            max_tokens=650,
        )

        reply = completion.choices[0].message.content or "I could not process that request."
        return CoachResponse(reply=reply)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Coach service temporarily unavailable")