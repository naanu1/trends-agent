import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv()

# We will use purely local MongoDB for fallback or an environment variable if provided
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
client = AsyncIOMotorClient(MONGO_URI)
db = client.trend_intelligence

# Collections
runs_collection = db.get_collection("runs")
