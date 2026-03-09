# Agentic AI Trend Intelligence System

## Setup Instructions

This system consists of a completely decoupled Python **FastAPI Backend** and a React **Next.js Frontend**. Because of this professional architecture, both servers must be running concurrently. Follow the precise steps below to deploy the system locally.

### Prerequisites
Before you start, ensure you have the following installed on your machine:
*   [Python 3.10+](https://www.python.org/downloads/)
*   [Node.js (v18+)](https://nodejs.org/)
*   [MongoDB Compass](https://www.mongodb.com/products/tools/compass) (if using a local database) OR a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster URL.

---

## 1. Environment Variable Configuration
The backend requires a strict `.env` configuration file to access the Cloud LLMs, search APIs, and database.

1. Navigate to the `backend/` directory.
2. Create a file named `.env`.
3. Open it and define the following exact keys:

```ini
# --- AI Providers ---
GEMINI_API_KEY="your-gemini-key-here"
GROQ_API_KEY="your-groq-key-here"

# --- Search Tools ---
TAVILY_API_KEY="your-tavily-key-here"
GNEWS_API_KEY="your-gnews-key-here"

# --- MongoDB Persistence ---
# Use this exact variable name. Example for Atlas: mongodb+srv://<username>:<password>@cluster0.mongodb.net
MONGO_URI="your-mongodb-connection-string-here"
```

---

## 2. Booting the Python Backend (FastAPI + LangGraph)

You must instantiate the virtual environment to ensure Python library compartmentalization.

1. Open a new terminal window at the root of the project (`/prod_agent`).
2. Source the virtual environment:
   * **Windows Base**: `.\venv\Scripts\activate` (Or use standard `python -m venv venv` if missing)
3. Navigate into the backend directory:
   ```bash
   cd backend
   ```
4. Install all the strict dependencies:
   ```bash
   pip install -r ../requirements.txt
   ```
5. Boot the FastAPI Server with standard `uvicorn` hot-reloading on port 8000:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
*If done correctly, you should open a browser to `http://127.0.0.1:8000/docs` and see the complete Swagger UI for the backend APIs.*

---

## 3. Booting the React Frontend (Next.js)

The frontend is a lightweight, responsive Tailwind dashboard linking directly to the local Python API.

1. Open a **second, separate terminal window** at the root of the project (`/prod_agent`).
2. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
3. Install the Node package modules:
   ```bash
   npm install
   ```
4. Start the Next.js development server:
   ```bash
   npm run dev
   ```

---

## 4. Execution

1. Open your web browser and navigate to exactly: **`http://localhost:3000`**
2. The UI will render immediately.
3. Configure your Intelligence Scan parameters (e.g., Quick Service Restaurants, Brands: KFC, McDonald's, Taco Bell, Geo: Global, Time Horizon: 30 Days).
4. Click **Start Intelligence Scan** to trigger the LangGraph orchestration. 
5. The real-time Server-Sent Events (SSE) will begin streaming the live autonomous agent logs natively into the User Interface.
