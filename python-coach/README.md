# VORTEX AI Coach - Python Backend

## Setup

1. Install Python 3.10+
2. Install dependencies:
   pip install -r requirements.txt

3. Create a .env file in this folder:
   GROQ_API_KEY=your_groq_api_key_here

4. Run the server:
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload

## API

POST /api/ai/coach
{
  "message": "What should I eat today?",
  "profile": { "bmi": 24, "weight": 75, "tdee": 2200, "fitness_goal": "lose_weight" },
  "todayFood": [{ "description": "Rice", "calories": 300 }],
  "history": []
}
