from langchain_core.prompts import PromptTemplate
from config import get_llm
import json
import time
import re
from datetime import datetime
import textwrap
def parse_robust_json(text):
    """Robustly parse JSON even if the LLM includes conversational text or markdown"""
    if not text:
        raise ValueError("Empty response text")
    
    text = text.strip()
    # Fix invalid unicode escapes like \u2,600 which crash python's json.loads
    text = re.sub(r'\\u(?![0-9a-fA-F]{4})', r'\\\\u', text)
    
    # Try finding markdown code block
    match = re.search(r"```(?:json)?(.*?)```", text, re.DOTALL | re.IGNORECASE)
    if match:
        text = match.group(1).strip()
    
    # Try locating the first { or [ and the last } or ]
    start_idx_brace = text.find('{')
    start_idx_bracket = text.find('[')
    
    start_idx = -1
    if start_idx_brace != -1 and start_idx_bracket != -1:
        start_idx = min(start_idx_brace, start_idx_bracket)
    else:
        start_idx = max(start_idx_brace, start_idx_bracket)
      
    if start_idx != -1:
        end_char = '}' if text[start_idx] == '{' else ']'
        end_idx = text.rfind(end_char)
        if end_idx != -1:
            try:
                candidate = text[start_idx:end_idx+1]
                return json.loads(candidate)
            except:
                pass
                
    # Fallback
    return json.loads(text)

def get_agent_llm(state, agent_name, temperature=0.1):
    """Helper to fetch the exact LLM specified for an agent"""
    provider = state.get("llm_providers", {}).get(agent_name, "gemini")
    return get_llm(provider, temperature)

def track_llm_call(llm, prompt, agent_name):
    """Executes the LLM and tracks tokens and time for Streamlit logging"""
    start_time = time.time()
    res = llm.invoke(prompt)
    time_taken = round(time.time() - start_time, 2)
    
    # Approximate or exact tokens. `usage_metadata` exists in newer langchain core
    input_tokens = getattr(res, "usage_metadata", {}).get("input_tokens", len(prompt) // 4)
    output_tokens = getattr(res, "usage_metadata", {}).get("output_tokens", len(res.content) // 4)
    
    log_entry = {
        "agent": agent_name,
        "time_taken": time_taken,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "prompt_snippet": prompt,  # NO TRUNCATION
        "response_snippet": res.content  # NO TRUNCATION
    }
    
    return res, log_entry

def agent1_query_generator(state):
    print("--- AGENT 1: Query Generator ---")
    llm = get_agent_llm(state, "agent1")
    
    industry = state["industry"]
    brands = state["brands"]
    geography = state["geography"]
    days = state["days_back"]
    
    prompt = f"""
    You are an expert Strategic Query Generator for global intelligence gathering.
    Current Date: {datetime.utcnow().strftime('%Y-%m-%d')}
    
    USER GOAL: Monitor trends, moves, and news for the following criteria:
    - Industry: {state["industry"]}
    - Brands: {brands}
    - Geography: {geography}
    - Time Range: Last {days} days
    
    Generate output in strictly standard valid JSON format, with the following structure:
    {{
        "industry_query": {{
            "gnews": "(Generate a concise boolean query for GNews. MUST BE UNDER 100 CHARACTERS.
    For GNews queries (STRICT MAXIMUM 100 CHARACTERS):
    - Must be extremely short.
    - DO NOT USE 'AND Global' or any geography unless it's a specific country.
    - KEEP IT SIMPLE. Example: '\"QSR\" OR \"Fast Food\"' 
    
    For Tavily queries (Longer, descriptive):
    - Example: 'latest business and technology news in the QSR industry specifically in {state["geography"] if state["geography"] else "Global"} over the last {state["days_back"]} days'
        }},
        "brand_queries": {{
            // Generate a dictionary key for each brand in the input
            "Brand1": {{
                "tavily": "(Descriptive query for Tavily, e.g. 'Brand1 AI strategy and recent innovations')"
            }}
        }}
    }}
    
    CRITICAL RESTRICTION: GNews queries MUST NOT EXCEED 100 CHARACTERS or the API will break. Keep them short and targeted with only 2 or 3 keywords!
    Make sure to factor in the given Geography if one is specified.
    Output ONLY valid JSON.
    """
    
    res, log_entry = track_llm_call(llm, prompt, "Agent 1 (Query Generator)")
    
    try:
        data = parse_robust_json(res.content)
        return {"industry_query": data.get("industry_query", {}), "brand_queries": data.get("brand_queries", {}), "run_logs": [log_entry]}
    except Exception as e:
        print(f"Error parsing Agent 1 JSON: {e}")
        fallback_brand = {b: {"gnews": f'"{b}"', "tavily": f'{b} latest business news {geography}'} for b in brands}
        return {
            "industry_query": {"gnews": f'"{industry}"', "tavily": f'{industry} industry trends {geography}'},
            "brand_queries": fallback_brand,
            "run_logs": [log_entry]
        }

# def agent3_gatekeeper(state, entity_type, entity_name, raw_data):
#     """
#     The Data Extraction Specialist (Runs 4 times total for Industry + Brands).
#     Limits contextual token size drastically.
#     """
#     print(f"--- AGENT 3: Gatekeeper extracting data for {entity_name} ---")
#     llm = get_agent_llm(state, "agent3", temperature=0.0) 
    
#     # Crucial Fix: Universal strict cutoff around ~25,000 tokens maximum for ALL models (max ~100k chars)
#     # plus special stricter tier for Groq to stay within tight TPM limits.
#     raw_str = json.dumps(raw_data)
#     provider = state.get("llm_providers", {}).get("agent3", "gemini").lower()
    
#     if "groq" in provider or "llama" in provider:
#         # Groq/Llama has STRICT limits. Keep under ~6000 tokens per prompt (25k chars).
#         if len(raw_str) > 85000:
#             raw_str = raw_str[:85000] + "... (truncated to respect Groq limits)"
#         time.sleep(8) # Mandatory buffer to avoid rate limit exceeded
#     else:
#         # Standard cutoff for Gemini to avoid going over 30K tokens per call
#         if len(raw_str) > 85000:
#             raw_str = raw_str[:85000] + "... (truncated for max token bounds)"
    
#     prompt = f"""
#     You are an elite Business Intelligence Data Extractor and Fact-Checker.
#     Your job is to read raw, noisy web-scraped data, extract highly relevant facts, and strictly map them to their authentic source URLs.

#     USER QUERY CONTEXT:
#     - Industry: {state["industry"]}
#     - Target Entity: {entity_name}
#     - Geography Constraint: {state["geography"] if state["geography"] else "Global"}
#     - Time Range: Last {state["days_back"]} days.

#     STRICT RULES FOR DATA & LINK VALIDATION (CRITICAL):
#     1. EXACT LINK MAPPING: You must only extract a fact if you can trace it directly to a specific block of text in the provided raw data. You MUST attach the exact 'url' that came with that specific text block. 
#     2. NO ORPHANED FACTS: If a fact does not have a corresponding URL in the raw data, DO NOT extract it. 
#     3. NO HALLUCINATED LINKS: Never invent, guess, or mix up URLs. The URL must match the exact source text you are summarizing.
#     4. DEDUPLICATION: If multiple URLs discuss the exact same event (e.g., "AWS UAE Outage"), merge the summary into one event, but list ALL the authentic URLs that provided that information.
#     5. GEOGRAPHY CHECK: Reject any news explicitly focused on regions outside the Geography Constraint.

#     TASK:
#     Analyze the raw JSON data below. Extract the distinct business moves or market shifts related to {entity_name}.
#     Provide the data in the EXACT JSON array format below:

#     [
#       {{
#         "event_name": "A short, precise 4-6 word title (e.g., 'AWS UAE Data Center Outage')",
#         "detailed_summary": "A precise 2-3 sentence summary of the event based ONLY on the provided text.",
#         "validated_source_links": [
#             {{
#                 "url": "The exact URL from the raw data that backs up this summary",
#                 "published_date": "The date attached to this specific URL",
#                 "source_name": "The publisher name (e.g., Forbes)"
#             }}
#         ],
#         "strategic_tags": ["List 1-2 tags: 'Expansion', 'Risk', 'Geopolitics', 'Partnership'"],
#         "relevance_score": Rate 1-10. (1 = Minor UI update, 10 = Massive acquisition, outage, or strategic shift. Use this to indicate how much this impacts the core business).
#       }}
#     ]
    
#     Raw Data to filter:
#     {raw_str}

#     OUTPUT ONLY VALID JSON. Start with [ and end with ]. Do not include markdown like ```json.
#     """
    
#     res, log_entry = track_llm_call(llm, prompt, f"Agent 3 (Extractor - {entity_name})")
    
#     try:
#         data = parse_robust_json(res.content)
#         return data, log_entry
#     except Exception as e:
#         print(f"Error parsing Agent 3 JSON for {entity_name}: {e}")
#         return [], log_entry

# def agent4_scoring_clustering(state):
#     print("--- AGENT 4: Scoring & Clustering Analyst ---")
#     llm = get_agent_llm(state, "agent4")
    
#     # Build data context
#     ind_data = json.dumps(state["extracted_industry_data"])
#     brand_data = json.dumps(state["extracted_brand_data"])
    
#     provider = state.get("llm_providers", {}).get("agent4", "gemini").lower()
#     if "groq" in provider or "llama" in provider:
#         # Trim aggregator to stay under rate limits
#         if len(ind_data) > 85000: ind_data = ind_data[:85000] + "..."
#         if len(brand_data) > 85000: brand_data = brand_data[:85000] + "..."
#         time.sleep(8)
#     else:
#         # Standard global trim limit
#         if len(ind_data) > 85000: ind_data = ind_data[:85000] + "..."
#         if len(brand_data) > 85000: brand_data = brand_data[:85000] + "..."
    
#     prompt = f"""
#     You are a Lead Market Research Analyst. 
#     I am providing you with extracted JSON data: 1 for the {state['industry']} industry, and 1 for each brand: {state['brands']}. 

#     STRICT RULES BEFORE YOU START:
#     1. FILTER: Ignore any event from the input data that has a 'relevance_score' lower than 6.
#     2. URL AUTHENTICITY: You must pass through the EXACT URLs and Dates provided in the input. DO NOT invent or alter URLs.

#     TASK 1: TOP INDUSTRY TRENDS
#     Group similar events to create EXACTLY 8 to 12 Top Industry Trends. 
#     For each trend, include:
#     - short_description
#     - why_trending
#     - supporting_sources: Array of objects containing the URL, Date, and Source Name.
#     - momentum_indicator: (1-10). FORMULA: Look at the dates. If >50% of the dates are within the last 7 days, score it 8-10. If the dates are mostly older than 14 days, score it 3-5.
#     - confidence_score_percent: FORMULA: If the trend is backed by 3+ distinct URLs, score it 85-100%. If backed by 1-2 URLs, score it 50-80%.

#     TASK 2: TOP BRAND TRENDS
#     For each brand, identify exactly 3 to 5 trends. For EACH trend include:
#     - trend_name
#     - competitive_signals (How does this impact rivals?)
#     - risks_opportunities (What is the business risk or opportunity?)
#     - supporting_sources: Array of objects containing the URL, Date, and Source Name.

#     DATA:
#     Industry Data: {ind_data}
#     Brand Data: {brand_data}

#     OUTPUT FORMAT (STRICT JSON):
#     {{
#       "industry_trends": [
#         {{
#           "trend": "Trend Name",
#           "short_description": "Description",
#           "why_trending": "Why it is trending",
#           "supporting_sources": [
#             {{"url": "https://...", "date": "2026-03-01", "source_name": "Forbes"}}
#           ],
#           "momentum_indicator": 8,
#           "confidence_score_percent": 90
#         }}
#       ],
#       "brand_trends": {{
#         "BrandName": [
#           {{
#             "trend_name": "Brand Trend",
#             "competitive_signals": "Signals...",
#             "risks_opportunities": "Risks...",
#             "supporting_sources": [
#               {{"url": "https://...", "date": "2026-03-01", "source_name": "TechCrunch"}}
#             ]
#           }}
#         ]
#       }}
#     }}
    
#     ONLY output valid JSON. Do not include markdown blocks like ```json.
#     """
    
#     res, log_entry = track_llm_call(llm, prompt, "Agent 4 (Scoring Module)")
    
#     try:
#         data = parse_robust_json(res.content)
#         return {"scored_trends": data, "run_logs": [log_entry]}
#     except Exception as e:
#         print(f"Error parsing Agent 4 JSON: {e}")
#         return {"scored_trends": {}, "run_logs": [log_entry]}
        
# def agent5_strategist(state):
#     print("--- AGENT 5: Executive Strategist ---")
#     llm = get_agent_llm(state, "agent5", temperature=0.3)
    
#     # Supply Agent 4's scored trends data straight to Agent 5
#     scored = json.dumps(state["scored_trends"])
    
#     prompt = f"""
#     You are a Chief Strategy Officer writing a report for a Fortune 500 CEO.
#     You have been provided with validated trend data, momentum scores, and brand strategies for the {state['industry']} sector in {state['geography'] or 'the Global Market'}.

#     TASK:
#     Write a highly professional, structured Executive Report using Markdown format. 

#     ZERO TOLERANCE RULE: Every trend you write MUST include the exact URLs provided in the JSON data. Do not hallucinate links.

#     YOU MUST STRICTLY FOLLOW THIS EXACT 3-SECTION FORMAT:

#     # Section 1: Overall Industry Trends
#     List exactly 8-12 industry trends. For each trend, clearly state it beautifully:

#     ### 1. [Name of the trend]
#     * **Short description**: [From JSON]
#     * **Why it's trending**: [From JSON]
#     * **Momentum indicator**: **[Score]/10**
#     * **Confidence score**: **[%]%**
#     * **Supporting sources**: 
#        * [Source Publisher Name](URL) - Date

#     # Section 2: Brand Trends
#     For each brand, list 3-5 trends. For each trend, clearly state it beautifully:
    
#     ### [Brand Name]: 1. [Name of the brand trend]
#     * **Competitive signals**: [From JSON]
#     * **Risks/opportunities**: [From JSON]
#     * **Supporting sources**: 
#        * [Source Publisher Name](URL) - Date

#     # Section 3: Structured Trend Report
    
#     ### Executive Summary
#     1 paragraph high-level market overview.

#     ### Trend Narrative
#     Choose the top 3 most important EXECUTABLE trends and explain them using this framework:
#     * **What:** What is the trend
#     * **Why:** Why is it happening
#     * **So What:** Why does it matter to the bottom line
#     * **Now What:** What immediate action should be taken

#     ### Evidence Citations
#     Summarize major evidence points and highly cited URLs formats as [Name](URL).

#     ### Recommended Actions
#     Provide 3 to 5 bullet points of strategic advice for a brand competing in this space.

#     Tone should be authoritative, data-driven, and concise. Do not use fluff. 
    
#     DATA to base your report on:
#     {scored}
#     """
    
#     res, log_entry = track_llm_call(llm, prompt, "Agent 5 (Strategist)")
#     return {"final_report": res.content, "run_logs": [log_entry]}


def agent3_gatekeeper(state, entity_type, entity_name, raw_data):
    print(f"--- AGENT 3: Gatekeeper extracting data for {entity_name} ---")
    llm = get_agent_llm(state, "agent3", temperature=0.0) 
    
    raw_str = json.dumps(raw_data)
    provider = state.get("llm_providers", {}).get("agent3", "gemini").lower()
    
    if "groq" in provider or "llama" in provider:
        if len(raw_str) > 85000: raw_str = raw_str[:85000] + "... (truncated)"
        time.sleep(8)
    else:
        if len(raw_str) > 85000: raw_str = raw_str[:85000] + "... (truncated)"
    
    prompt = f"""
    You are an elite Business Intelligence Data Extractor and Fact-Checker.
    Your job is to read raw, noisy web-scraped data, extract highly relevant facts, and strictly map them to their authentic source URLs.

    USER QUERY CONTEXT:
    - Industry: {state["industry"]}
    - Target Entity: {entity_name}
    - Geography Constraint: {state["geography"] if state["geography"] else "Global"}

    STRICT RULES FOR DATA (CRITICAL):
    1. EXACT LINK MAPPING: Attach the exact 'url' to the extracted fact.
    2. NO HALLUCINATION: Never invent URLs.
    3. STRICT DATE FORMATTING: You must NEVER use words like "Winter", "Late", or month names. EVERY single date MUST be formatted strictly as YYYY-MM-DD. If only a year is given, use YYYY-01-01.

    TASK:
    Analyze the raw JSON data below. Provide the data in the EXACT JSON array format below:

    [
      {{
        "event_name": "A short, precise 4-6 word title",
        "detailed_summary": "A precise 2-3 sentence summary based ONLY on the provided text.",
        "validated_source_links": [
            {{
                "url": "The exact URL",
                "published_date": "YYYY-MM-DD",
                "source_name": "Publisher name"
            }}
        ],
        "strategic_category": "Classify into ONE: Product Innovation, Pricing & Promotions, Technology, Customer Experience, Sustainability, Supply Chain, Market Expansion",
        "sentiment_tag": "Positive, Negative, or Neutral",
        "channel_type": "News, Blogs, Forums, Twitter/X, or Other",
        "target_audience": "Who is impacted? (e.g., Budget-conscious consumers)",
        "consumer_motive": "Why are they engaging? (e.g., Inflation pressure)",
        "attributes": ["List 2-4 key features discussed"],
        "specific_event_date": "CRITICAL: FORMAT ONLY AS YYYY-MM-DD. Example: 2026-02-15.",
        "relevance_score": Rate 1-10 on business impact.
      }}
    ]
    
    Raw Data:
    {raw_str}

    OUTPUT ONLY VALID JSON. Start with [ and end with ]. Do not include markdown.
    """
    
    res, log_entry = track_llm_call(llm, prompt, f"Agent 3 (Extractor - {entity_name})")
    
    try:
        data = parse_robust_json(res.content)
        return data, log_entry
    except Exception as e:
        print(f"Error parsing Agent 3 JSON for {entity_name}: {e}")
        return [], log_entry


def agent4_scoring_clustering(state):
    print("--- AGENT 4: Scoring & Clustering Analyst ---")
    llm = get_agent_llm(state, "agent4")
    
    ind_data = json.dumps(state["extracted_industry_data"])
    brand_data = json.dumps(state["extracted_brand_data"])
    
    provider = state.get("llm_providers", {}).get("agent4", "gemini").lower()
    if "groq" in provider or "llama" in provider:
        if len(ind_data) > 85000: ind_data = ind_data[:85000] + "..."
        if len(brand_data) > 85000: brand_data = brand_data[:85000] + "..."
        time.sleep(8)
    else:
        if len(ind_data) > 85000: ind_data = ind_data[:85000] + "..."
        if len(brand_data) > 85000: brand_data = brand_data[:85000] + "..."
    
    prompt = f"""
    You are a Lead Market Research Analyst. 
    I am providing you with extracted JSON data: 1 for the {state['industry']} industry, and 1 for each brand: {state['brands']}. 

    STRICT MATHEMATICAL & DATA RULES (CRITICAL):
    1. TREND SCORE (1-100): Calculate a 'trend_score' using: Topic Frequency + Growth Rate + Source Diversity + Brand Participation.
    2. MOMENTUM SCORE: Use [Low, Medium, High, Explosive] based on: Mention growth, Velocity change, Media pickup.
    3. CONFIDENCE SCORE: Calculate percentage based on: Source credibility (35%), Topic consistency (25%), Cross platform presence (25%), Evidence depth (15%).
    4. GROWTH RATE MATH (CRITICAL FIX): NEVER output "+999%" or "Inf%". If Week 1 is 0, output "N/A". If Week 4 > Week 1, output a realistic positive percentage (e.g., "+45%"). If Week 4 < Week 1, output a negative percentage (e.g., "-25%").
    5. COMPETITIVE SIGNALS (CRITICAL FIX): You MUST provide at least one competitive signal for EVERY brand trend. DO NOT LEAVE THE ARRAY EMPTY. If no direct competitor is mentioned in the text, you must output: [{{"competitor": "Broader Market", "signal": "General industry shift"}}]

    TASK 1: TOP INDUSTRY TRENDS
    Group similar events to create EXACTLY 10 Top Industry Trends (IMPACT Framework). Include the 4 'radar_metrics' (score 1-10).

    TASK 2: BRAND TRENDS & COMPARATIVE ANALYTICS
    For each brand, identify EXACTLY 4 trends. Generate brand_sentiment_counts, brand_category_focus, and brand_competency_matrix.

    TASK 3: COMPETITIVE OVERLAP & GLOBAL SIGNALS
    Identify share_of_voice_percentages, shared_trends, unique_trends, and global_signals (Assign severity/impact).

    DATA:
    Industry Data: {ind_data}
    Brand Data: {brand_data}

    OUTPUT FORMAT (STRICT JSON):
    {{
      "industry_trends": [
        {{
          "trend_name": "String",
          "trend_score": 85,
          "strategic_category": "String",
          "short_description": "String",
          "why_trending": "String",
          "momentum_indicator": "Low/Medium/High/Explosive",
          "week_by_week_momentum": {{"Week_1": 0, "Week_2": 0, "Week_3": 0, "Week_4": 0}},
          "confidence_score_percent": 90,
          "supporting_sources": [{{"url": "String", "date": "YYYY-MM-DD", "source_name": "String"}}],
          "impact_analysis": {{
             "Identify": ["String"],
             "Motive": ["String"],
             "Perception": {{"Positive": ["String"], "Negative": ["String"], "Neutral": ["String"]}},
             "Attributes": ["String"],
             "Channel_Distribution": {{"News": "100%", "Twitter/X": "0%", "Blogs": "0%", "Forums": "0%", "Other": "0%"}},
             "Timeline": [{{"date": "YYYY-MM-DD", "event": "String"}}]
          }},
          "emerging_trend_data": {{
             "growth_rate_percent": "String", 
             "early_signal": "Declining/Stable/Emerging",
             "radar_metrics": {{"growth_rate": 8, "industry_coverage": 5, "consumer_interest": 7, "brand_adoption": 4}}
          }}
        }}
      ],
      "brand_trends": {{
        "BrandName": {{
          "trends": [
            {{
              "trend_name": "String",
              "what": "String",
              "why": "String",
              "so_what": "String",
              "now_what": "String",
              "competitive_signals": [{{"competitor": "String", "signal": "String"}}],
              "risks": ["String"],
              "opportunities": ["String"]
            }}
          ],
          "brand_competency_matrix": {{"Innovation": 8, "Market Presence": 9, "Resilience": 7}},
          "brand_sentiment_counts": {{"Positive": 3, "Neutral": 1, "Negative": 0}},
          "brand_category_focus": {{"Product Innovation": 2, "Pricing": 1}}
        }}
      }},
      "competitive_analysis": {{
        "share_of_voice_percentages": {{"Brand1": "45%", "Brand2": "35%"}},
        "shared_trends": [{{"trend_name": "String", "brands": ["Brand1", "Brand2"], "description": "String"}}],
        "unique_trends": {{"BrandName": ["String"]}}
      }},
      "global_signals": {{
         "global_risk_signals": [{{"risk": "String", "severity": "High", "plot_coordinates": {{"x_impact": 9, "y_probability": 8}}}}],
         "global_opportunity_signals": [{{"opportunity": "String", "impact": "High", "plot_coordinates": {{"x_impact": 8, "y_probability": 6}}}}]
      }},
      "strategic_recommendations": {{
         "immediate": ["String"],
         "medium_term": ["String"],
         "long_term": ["String"]
      }}
    }}
    ONLY output valid JSON.
    """
    
    res, log_entry = track_llm_call(llm, prompt, "Agent 4 (Scoring Module)")
    
    try:
        data = parse_robust_json(res.content)
        return {"scored_trends": data, "run_logs": [log_entry]}
    except Exception as e:
        print(f"Error parsing Agent 4 JSON: {e}")
        return {"scored_trends": {}, "run_logs": [log_entry]}


def agent5_strategist(state):
    print("--- AGENT 5: Executive Strategist ---")
    llm = get_agent_llm(state, "agent5", temperature=0.1)
    
    scored = json.dumps(state["scored_trends"])
    brands_str = ", ".join(state["brands"])
    
    prompt = textwrap.dedent(f"""
    You are a Chief Strategy Officer formatting a boardroom report.
    TASK: Write a highly professional Executive Report using Markdown format mirroring the exact 9-section structure below. 
    
    CRITICAL INSTRUCTION: You MUST place the exact text tags [RENDER_CHART: Chart_Name] exactly where they appear in this template. 

    ### STRUCTURE TO FOLLOW STRICTLY:

    # 1. Executive Trend Intelligence Summary
    **Industry:** {state["industry"]}
    **Brands Analyzed:** {brands_str}
    **Geography:** {state["geography"] or "Global"}
    **Time Window:** Last {state["days_back"]} Days

    **Key Intelligence Highlights**
    
    | Metric | Value |
    | :--- | :--- |
    | Industry Trends Detected | [Number] |
    | Brand Trends Detected | [Number] |
    | Emerging Trends | [Number] |

    **Top Emerging Industry Themes**
    * [Theme 1]
    * [Theme 2]

    # 2. Industry Trend Landscape
    [RENDER_CHART: All-In-One Executive Hook]

    # 3. Top Industry Trends
    (For each trend in industry_trends, format exactly like this):
    
    ### Trend: [trend_name]
    **Trend Score:** [trend_score]/100
    *(Methodology: Topic Frequency + Growth Rate + Source Diversity + Brand Participation)*
    
    **Trend Summary:** [short_description]
    **Why It's Trending:** [why_trending]
    
    **Momentum Indicator:** Trend Growth: [momentum_indicator]
    *(Scale: Low / Medium / High / Explosive - based on Mention growth, Velocity change, Media pickup)*
    
    | Week | Mentions |
    | :--- | :--- |
    | Week 1 | [Week_1] |
    | Week 2 | [Week_2] |
    | Week 3 | [Week_3] |
    | Week 4 | [Week_4] |

    **Confidence Score:** [confidence_score_percent]%
    *(Factors considered: Source credibility 35%, Topic consistency 25%, Cross platform presence 25%, Evidence depth 15%)*

    **Evidence Sources:** 
    
    | Source | Date | Link |
    | :--- | :--- | :--- |
    | [Source Name] | [Date] | [URL] |

    **IMPACT Analysis**
    **I — Identify**
    * [List audiences]
    
    **M — Motive**
    * [List motives]
    
    **P — Perception**
    * Positive: [List] 
    * Negative: [List] 
    * Neutral: [List]
    
    **A — Attributes**
    * [List attributes]
    
    **C — Channel**
    
    | Channel | Share |
    | :--- | :--- |
    | News | [News %] |
    | Twitter/X | [Twitter/X %] |
    | Blogs | [Blogs %] |
    | Forums | [Forums %] |

    [RENDER_CHART: Channel Distribution]

    **T — Time**
    
    | Date | Event |
    | :--- | :--- |
    | [Date] | [Event] |

    # 4. Brand Trend Intelligence
    (For each brand, output the following):
    ## [Brand Name] Trend Intelligence
    [RENDER_CHART: Brand Sentiment & Competency]

    **Top Brand Trends**
    * [List trend names]
    
    (For EACH trend under this brand, output):
    ### [Trend Name]
    **What:** [what]
    **Why:** [why]
    **So What:** [so_what]
    **Now What:** [now_what]
    
    **Competitive Signals:**
    (If empty, output 'No competitive signals present.')
    
    | Competitor | Signal |
    | :--- | :--- |
    | [Competitor] | [Signal] |

    **Risks**
    * [List risks]
    
    **Opportunities**
    * [List opportunities]

    # 5. Competitive Intelligence Map
    [RENDER_CHART: Competitive Trend Map]

    **Shared Trends:** * [List shared_trends]
    **Unique Brand Moves:** * [List unique_trends per brand]

    # 6. Emerging Trend Detection
    
    | Trend | Growth Rate | Early Signal |
    | :--- | :--- | :--- |
    | [Trend Name] | [growth_rate_percent] | [early_signal] |

    [RENDER_CHART: Emerging Trend Radar]
    Measures: Growth rate, Industry coverage, Consumer interest, Brand adoption

    # 7. Risk & Opportunity Signals
    **Risk Signals**
    
    | Risk | Severity |
    | :--- | :--- |
    | [Risk] | [Severity] |
    
    **Opportunity Signals**
    
    | Opportunity | Impact |
    | :--- | :--- |
    | [Opportunity] | [Impact] |

    # 8. Strategic Recommendations
    **Immediate Actions**
    * [List]
    
    **Medium-Term Actions**
    * [List]
    
    **Long-Term Strategic Moves**
    * [List]

    DATA TO USE:
    {scored}
    """)
    
    res, log_entry = track_llm_call(llm, prompt, "Agent 5 (Strategist)")
    return {"final_report": res.content, "run_logs": [log_entry]}




def agent8_strategic_consultant(state):
    print("--- AGENT 8: McKinsey Strategic Consultant ---")
    llm = get_agent_llm(state, "agent8", temperature=0.4) # Slightly higher temp for strategic creativity
    
    json_data = json.dumps(state.get("scored_trends", {}))
    
    prompt = textwrap.dedent(f"""
    You are a Senior Partner at McKinsey.
    You are advising the CEO of the leading brand among {state['brands']} in the {state['industry']} sector.

    You have received the following raw market intelligence JSON:
    {json_data}

    TASK: Ignore the general trends. Focus ONLY on the 'brand_competency_matrix' and the 'market_white_space' (if implicitly found in the JSON or synthesize it).
    Write a brutal, direct "Consulting Addendum" in Markdown.

    Structure MUST be exactly:
    
    # Consulting Addendum

    ### 1. Brutal Gap Analysis
    (Compare the brands directly based on their competencies and signals. Who is failing? Who is winning?)

    ### 2. The White-Space Deep Dive
    (Expand severely on the detected market_white_space or competitive edge. Why has no one captured this yet? What is the barrier to entry?)

    ### 3. The 90-Day Attack Plan
    (Write a literal Week 1 to Week 12 tactical roadmap for the primary brand to steal market share using the white-space).
    """)
    
    res, log_entry = track_llm_call(llm, prompt, "Agent 8 (McKinsey Advisory)")
    return {"consulting_addendum": res.content, "run_logs": [log_entry]}