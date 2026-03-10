import time
import json
from langgraph.graph import StateGraph, END
from state import AgentState
from agents import agent1_query_generator, agent3_gatekeeper, agent4_scoring_clustering, agent5_strategist, agent8_strategic_consultant
from tools import fetch_gnews_paginated, fetch_tavily_data

def generate_queries(state: AgentState):
    return agent1_query_generator(state)

def fetch_data(state: AgentState):
    print("--- AGENT 2: Data Fetcher ---")
    start_time = time.time()
    ind_q = state.get("industry_query", {})
    brand_q = state.get("brand_queries", {})
    days = state.get("days_back", 30)
    geo = state.get("geography", "")
    
    # 1 page each = fast and safe
    raw_ind = {
        "volume": fetch_gnews_paginated(ind_q.get("gnews", state["industry"]), days, geo, 1),
        "deep": fetch_tavily_data(ind_q.get("tavily", state["industry"]), days)
    }
    
    raw_brands = {}
    for brand in state["brands"]:
        bq = brand_q.get(brand, {})
        raw_brands[brand] = {
            "volume": fetch_gnews_paginated(bq.get("gnews", bq.get("gnews", brand)), days, geo, 1),
            "deep": fetch_tavily_data(bq.get("tavily", bq.get("tavily", brand)), days)
        }
        
    duration = round(time.time() - start_time, 2)
    log_entry = {
        "agent": "Agent 2 (Data Fetcher - ALL)",
        "time_taken": duration,
        "input_tokens": 0,
        "output_tokens": 0,
        "prompt_snippet": json.dumps({"industry_query": ind_q, "brand_queries": brand_q}, indent=2),
        "response_snippet": json.dumps({"raw_industry_data": raw_ind, "raw_brand_data": raw_brands}, indent=2)
    }
        
    return {"raw_industry_data": raw_ind, "raw_brand_data": raw_brands, "run_logs": [log_entry]}

def extract_insights(state: AgentState):
    """
    Map-Reduce parallel step simulated sequentially. 
    Executes the gatekeeper 4 times independently.
    """
    logs = []
    
    extracted_ind, log = agent3_gatekeeper(state, "Industry", state["industry"], state["raw_industry_data"])
    logs.append(log)
    
    extracted_brands = {}
    for brand in state["brands"]:
        extracted_brands[brand], log = agent3_gatekeeper(state, "Brand", brand, state["raw_brand_data"].get(brand, {}))
        logs.append(log)
        
    return {"extracted_industry_data": extracted_ind, "extracted_brand_data": extracted_brands, "run_logs": logs}

def scoring_and_clustering(state: AgentState):
    return agent4_scoring_clustering(state)

def build_report(state: AgentState):
    return agent5_strategist(state)

def strategic_consulting(state: AgentState):
    return agent8_strategic_consultant(state)

def build_graph():
    workflow = StateGraph(AgentState)
    
    # Add nodes corresponding to agents
    workflow.add_node("Agent1_Query", generate_queries)
    workflow.add_node("Agent2_Fetch", fetch_data)
    workflow.add_node("Agent3_Extract", extract_insights)
    workflow.add_node("Agent4_Score", scoring_and_clustering)
    workflow.add_node("Agent5_Report", build_report)
    workflow.add_node("Agent8_Consulting", strategic_consulting)
    
    # Connect graph execution order
    workflow.set_entry_point("Agent1_Query")
    workflow.add_edge("Agent1_Query", "Agent2_Fetch")
    workflow.add_edge("Agent2_Fetch", "Agent3_Extract")
    workflow.add_edge("Agent3_Extract", "Agent4_Score")
    workflow.add_edge("Agent4_Score", "Agent5_Report")
    workflow.add_edge("Agent5_Report", "Agent8_Consulting")
    workflow.add_edge("Agent8_Consulting", END)
    
    return workflow.compile()
