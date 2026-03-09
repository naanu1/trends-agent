import os
from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_groq import ChatGroq

# ==========================================
# 1. CONFIGURATION & API KEYS
# ==========================================
# Load environment variables from the .env file globally so every module can access them.
load_dotenv()

GNEWS_API_KEY = os.environ.get("GNEWS_API_KEY", "")
TAVILY_API_KEY = os.environ.get("TAVILY_API_KEY", "")

# -------------------------------------------------------------
# You can define the default LLM mappings for each agent here.
# For example, if you want only Agent 3 to use Groq, change it.
# -------------------------------------------------------------
DEFAULT_AGENT_LLM_CONFIG = {
    "agent1": "gemini",  # Query Generator
    "agent3": "gemini",    # The Gatekeeper (Map-Reduce Filter) - Try 'groq' here if Gemini limits triggers
    "agent4": "gemini",  # Scoring and Clustering
    "agent5": "gemini"   # Final Report Writer
}

def get_llm(provider="gemini", temperature=0.1):
    """
    LLM Factory function. Instantiates the correct LLM class.
    It expects GOOGLE_API_KEY and GROQ_API_KEY to be available in the .env file.
    """
    provider = provider.lower()
    if provider == "gemini":
        # Using Gemini 2.5 Flash
        api_key = os.environ.get("GOOGLE_API_KEY")
        if not api_key:
            raise ValueError("GOOGLE_API_KEY is missing from .env context")
            
        return ChatGoogleGenerativeAI(
            model="gemini-3-flash-preview",
            temperature=temperature,
            api_key=api_key,
            max_retries=2
        )
    elif provider == "groq":
        # Using Llama 3 on Groq
        api_key = os.environ.get("GROQ_API_KEY")
        if not api_key:
            raise ValueError("GROQ_API_KEY is missing from .env context")
            
        return ChatGroq(
            model_name="meta-llama/llama-4-scout-17b-16e-instruct",
            temperature=temperature,
            api_key=api_key,
            max_retries=2
        )
    else:
        raise ValueError(f"Unsupported LLM provider: {provider}")
