from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import json
import asyncio
from datetime import datetime

from database import runs_collection
from graph import build_graph
from config import DEFAULT_AGENT_LLM_CONFIG

app = FastAPI(title="Agentic Trend Intelligence API")

# Setup CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this!
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class PipelineRequest(BaseModel):
    industry: str
    brands: List[str]
    geography: str
    days_back: int
    llm_providers: Optional[Dict[str, str]] = None

@app.post("/api/run")
async def run_pipeline(request: PipelineRequest):
    """
    Executes the LangGraph Multi-Agent pipeline.
    Yields Server-Sent Events (SSE) representing live streaming logs to the Next.js Frontend.
    Saves the final object to MongoDB automatically on completion.
    """
    brands = [b.strip() for b in request.brands if b.strip()]
    
    # Configure defaults falling back to user requests
    llm_providers = request.llm_providers or DEFAULT_AGENT_LLM_CONFIG
    
    initial_state = {
        "industry": request.industry,
        "brands": brands,
        "geography": request.geography,
        "days_back": request.days_back,
        "llm_providers": llm_providers,
        "run_logs": []
    }
    
    workflow = build_graph()
    
    async def sse_generator():
        accumulated_logs = []
        final_output_state = {}
        
        # Wrapping synchronous LangGraph stream iteration into a thread block yielding SSE
        try:
            # Note: For production large concurrency, migrating to async nodes (.astream) is ideal.
            # Using standard stream with asyncio to thread in a minimal SSE format.
            for update in workflow.stream(initial_state):
                for node_name, node_state in update.items():
                    if "run_logs" in node_state:
                        new_logs = node_state["run_logs"]
                        accumulated_logs.extend(new_logs)
                        
                        # Pack chunk to Frontend immediately
                        chunk = {
                            "type": "agent_update",
                            "node": node_name,
                            "logs": new_logs
                        }
                        yield f"data: {json.dumps(chunk)}\n\n"
                    
                    final_output_state.update(node_state)
                    # Yielding a small async breather
                    await asyncio.sleep(0.01)

            # Execution is finished! Save to MongoDB.
            doc = {
                "timestamp": datetime.utcnow(),
                "inputs": initial_state,
                "agent_logs": accumulated_logs,
                "final_report": final_output_state.get("final_report", "") if final_output_state else "",
                "consulting_addendum": final_output_state.get("consulting_addendum", "") if final_output_state else "",
                "scored_trends": final_output_state.get("scored_trends", {}) if final_output_state else {}
            }
            
            # Insert into database asynchronously
            result = await runs_collection.insert_one(doc)
            
            # Send Final Complete Event with document ID
            final_chunk = {
                "type": "complete",
                "run_id": str(result.inserted_id),
                "final_report": doc["final_report"],
                "consulting_addendum": doc["consulting_addendum"],
                "scored_trends": doc["scored_trends"],
            }
            yield f"data: {json.dumps(final_chunk)}\n\n"
            
        except Exception as e:
            import traceback
            error_chunk = {
                "type": "error",
                "message": str(e),
                "traceback": traceback.format_exc()
            }
            yield f"data: {json.dumps(error_chunk)}\n\n"
            
    return StreamingResponse(sse_generator(), media_type="text/event-stream")

@app.get("/api/history")
async def get_history():
    """Retrieve all historical runs metadata from MongoDB"""
    cursor = runs_collection.find({}, {"inputs": 1, "timestamp": 1, "final_report": 1}).sort("timestamp", -1)
    results = []
    async for doc in cursor:
        doc["_id"] = str(doc["_id"])
        
        # We only send a snippet of the report to the list view
        report = doc.get("final_report", "")
        doc["report_snippet"] = report[:200] + "..." if len(report) > 200 else report
        
        results.append(doc)
    return {"runs": results}

@app.get("/api/history/{run_id}")
async def get_single_run(run_id: str):
    """Retrieve an absolute detailed historical run (inputs, tokens, payloads) for Dev/User View"""
    from bson.objectid import ObjectId
    try:
        doc = await runs_collection.find_one({"_id": ObjectId(run_id)})
        if not doc:
            raise HTTPException(status_code=404, detail="Run not found in MongoDB")
        doc["_id"] = str(doc["_id"])
        return doc
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid ID or DB error: {str(e)}")
