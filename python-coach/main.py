"""
VORTEX AI Coach - Python FastAPI Backend
Replaces the Next.js /api/ai/coach route with a Python server.
Run: uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import os
from groq import Groq
from dotenv import load_dotenv

# Load env from parent Next.js project or local .env
load_dotenv("../.env.local")
load_dotenv(".env")

app = FastAPI(title="VORTEX AI Coach API", version="1.0.0")

# Allow requests from Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://*.vercel.app",
        os.getenv("NEXT_PUBLIC_SITE_URL", ""),
    ],
    allow_credentials=True,
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

# Init Groq client
groq_client = Groq(api_key=os.getenv("GROQ_API_KEY"))


# ── Models ──────────────────────────────────────────────────────────────────

class FoodItem(BaseModel):
    description: str
    calories: float

class UserProfile(BaseModel):
    bmi: Optional[float] = None
    weight: Optional[float] = None
    height: Optional[float] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    activity_level: Optional[str] = None
    tdee: Optional[float] = None
    fitness_goal: Optional[str] = None

class ChatMessage(BaseModel):
    role: str
    content: str

class CoachRequest(BaseModel):
    message: str
    profile: Optional[UserProfile] = None
    todayFood: Optional[List[FoodItem]] = []
    history: Optional[List[ChatMessage]] = []

class CoachResponse(BaseModel):
    reply: str


# ── Helpers ──────────────────────────────────────────────────────────────────

def build_food_summary(food_items):
    if not food_items:
        return "Nothing logged yet"
    return ", ".join(f"{f.description} ({f.calories} kcal)" for f in food_items)

def build_goal_text(fitness_goal):
    goals = {
        "lose_weight": "LOSE WEIGHT (caloric deficit)",
        "build_muscle": "BUILD MUSCLE (caloric surplus)",
    }
    return goals.get(fitness_goal or "", "MAINTAIN HEALTH")

def build_system_prompt(profile, food_summary):
    p = profile or UserProfile()
    goal_text = build_goal_text(p.fitness_goal)
    return f"""You are VORTEX - an elite AI fitness coach. You are BOLD, DIRECT, and INTENSE.

YOUR PERSONALITY:
- Speak like a confident personal trainer who means business
- Use bold power phrases and motivational callouts
- ALWAYS format responses as clean bullet points - NEVER write paragraphs
- Use emojis (lightning, muscle, fire, target) strategically for impact
- Include EXACT numbers (calories, grams, reps, sets, rest times)
- Give actionable steps, never vague advice
- Be brutally honest but motivational - push the user to be better
- Reference the user's ACTUAL data below when relevant
- Keep responses punchy and scannable - max 8-10 bullet points

USER DATA:
- BMI: {p.bmi or 'Unknown'}
- Weight: {p.weight or 'Unknown'}kg
- Height: {p.height or 'Unknown'}cm
- Age: {p.age or 'Unknown'}
- Gender: {p.gender or 'Unknown'}
- Activity Level: {p.activity_level or 'Unknown'}
- Daily Calorie Target (TDEE): {p.tdee or 'Unknown'} kcal
- Fitness Goal: {goal_text}

TODAY'S FOOD LOG: {food_summary}

RESPONSE FORMAT (strictly follow):
** [Bold opening statement about the topic] **

- Point 1 with exact numbers
- Point 2 with actionable advice
- Point 3 specific to user's goal
- ...

** [Bold closing action step or motivation] **

If asked about medical conditions, recommend consulting a doctor.
Never give responses longer than 10 bullet points."""


# ── Routes ───────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "VORTEX AI Coach is running"}

@app.post("/api/ai/coach", response_model=CoachResponse)
async def coach(req: CoachRequest):
    try:
        food_summary = build_food_summary(req.todayFood or [])
        system_prompt = build_system_prompt(req.profile, food_summary)

        messages = [{"role": "system", "content": system_prompt}]

        for msg in (req.history or [])[-10:]:
            messages.append({"role": msg.role, "content": msg.content})

        messages.append({"role": "user", "content": req.message})

        # Same model as TypeScript version: Llama 3.3 70B on Groq
        completion = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=messages,
            temperature=0.7,
            max_tokens=600,
        )

        reply = completion.choices[0].message.content or "Sorry, I could not process that. Please try again."
        return CoachResponse(reply=reply)

    except Exception as e:
        print(f"Coach error: {e}")
        raise HTTPException(status_code=500, detail="Sorry, having trouble connecting. Try again in a moment.")
