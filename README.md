# Market Intelligence Agent System

Welcome to the Market Intelligence Agent project. This application uses a team of AI agents to autonomously research, validate, score, and report on competitive market trends.

The application is split into two parts: a Python **FastAPI** backend that runs the LangGraph agent pipeline, and a React **Next.js** frontend dashboard that visualizes the results.

## Quick Setup Guide

You'll need both Python (3.10+) and Node.js (v18+) installed to run this project. 

### 1. Set Up Environment Variables
In the `backend/` folder, create a file named `.env` based on the `.env.example` file:

```ini
# --- AI Providers ---
GOOGLE_API_KEY="your-google-api-key-here"
GROQ_API_KEY="your-groq-key-here"

# --- Search Tools ---
TAVILY_API_KEY="your-tavily-key-here"
GNEWS_API_KEY="your-gnews-key-here"

# --- Database ---
MONGO_URI="your-mongodb-connection-string-here"
```

### 2. Start the Backend Server
Open a terminal, go to the root of the project, and run:

```bash
cd backend
# Create and activate a virtual environment if you haven't already
python -m venv venv
# Windows: .\venv\Scripts\activate
# Mac/Linux: source venv/bin/activate

# Install requirements (including the newly added json_repair)
pip install -r requirements.txt
pip install json_repair

# Start the server
uvicorn main:app --reload --port 8000
```
*The API is now running. You can check the docs at `http://127.0.0.1:8000/docs`.*

### 3. Start the Frontend Dashboard
Open a **second** terminal window, go to the project root, and run:

```bash
cd frontend

# Install node modules
npm install

# Start the dev server
npm run dev
```

### 4. Run a Scan!
1. Open your browser and go to `http://localhost:3000`.
2. Fill out the scan parameters (e.g., Quick Service Restaurants, Brands: KFC, McDonald's, 30 Days).
3. Click **Start Intelligence Scan**.
4. You will see a live "Server-Sent Events" terminal UI showing exactly what the agents are doing in real-time.
5. Once complete, you can review the visualizations, read the executive summary, and use the **Export to PDF** button to save a perfectly formatted report. You can also visit the "History" tab to pull up past reports directly from the MongoDB database.
