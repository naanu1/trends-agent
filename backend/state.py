import operator
from typing import Dict, TypedDict, List, Annotated

class AgentState(TypedDict):
    # Inputs
    industry: str
    brands: List[str]
    geography: str
    days_back: int
    
    # Generated Queries (Agent 1)
    industry_query: dict # { "gnews": "", "tavily": "" }
    brand_queries: dict # { "brand1": {"gnews": "", "tavily": ""}, ... }
    
    # Raw Data (Agent 2)
    raw_industry_data: dict
    raw_brand_data: dict # { "brand1": dict, ... }
    
    # Extracted Data (Agent 3 - Gatekeeper)
    extracted_industry_data: list
    extracted_brand_data: dict # { "brand1": list, ... }
    
    # Scored and Clustered Trends (Agent 4)
    scored_trends: dict # { "industry_trends": [], "brand_trends": {} }
    
    # Final Report (Agent 5)
    final_report: str
    
    # Consulting Addendum (Agent 8)
    consulting_addendum: str
    
    # Config specific LLM providers per agent dict
    llm_providers: Dict[str, str] # e.g. {"agent1": "gemini", "agent3": "groq", etc.}
    
    # Diagnostics & Developer Logs
    run_logs: Annotated[list, operator.add]
