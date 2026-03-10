from langchain_core.prompts import PromptTemplate
from config import get_llm
import json
import time
import re
from datetime import datetime
import textwrap
def parse_robust_json(text):
    """Robustly parse JSON even if the LLM includes conversational text,
    markdown fences, trailing commas, truncated output, or other defects."""
    if not text:
        raise ValueError("Empty response text")

    text = text.strip()

    # ── 1. Strip markdown fences ──────────────────────────────────────────────
    match = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL | re.IGNORECASE)
    if match:
        text = match.group(1).strip()

    # ── 2. Isolate top-level JSON object/array ────────────────────────────────
    s_brace = text.find('{')
    s_bracket = text.find('[')
    if s_brace == -1 and s_bracket == -1:
        raise ValueError("No JSON structure found")
    if s_brace == -1:
        start = s_bracket
        close = ']'
    elif s_bracket == -1:
        start = s_brace
        close = '}'
    else:
        start = min(s_brace, s_bracket)
        close = '}' if text[start] == '{' else ']'

    end = text.rfind(close)
    if end == -1:
        raise ValueError("No closing bracket found")
    text = text[start:end + 1]

    def attempt_repairs(s):
        """Apply a sequence of heuristic repairs and return list of candidates to try."""
        candidates = [s]  # always try raw first

        # Remove control characters except standard whitespace
        cleaned = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', s)
        candidates.append(cleaned)

        # Fix invalid unicode escapes  e.g. \u2,600
        fixed_uni = re.sub(r'\\u(?![0-9a-fA-F]{4})', r'\\\\u', cleaned)
        candidates.append(fixed_uni)

        # Remove trailing commas before } or ]
        no_trail = re.sub(r',\s*([\]}])', r'\1', fixed_uni)
        candidates.append(no_trail)

        # Remove trailing comma at very end before closing brace/bracket
        no_trail2 = re.sub(r',\s*$', '', no_trail.rstrip())
        if not no_trail2.endswith(('}', ']')):
            no_trail2 += close
        candidates.append(no_trail2)

        # Replace single-quoted strings with double-quoted (simple heuristic)
        single_to_double = re.sub(r"(?<!\\)'([^']*?)(?<!\\)'", r'"\1"', no_trail)
        candidates.append(single_to_double)

        # Truncation repair: close all open brackects/braces
        def close_open(raw):
            stack = []
            in_str = False
            esc = False
            for ch in raw:
                if esc:
                    esc = False
                    continue
                if ch == '\\':
                    esc = True
                    continue
                if ch == '"' and not esc:
                    in_str = not in_str
                    continue
                if in_str:
                    continue
                if ch in ('{', '['):
                    stack.append('}' if ch == '{' else ']')
                elif ch in ('}', ']') and stack:
                    stack.pop()
            return raw + ''.join(reversed(stack))

        candidates.append(close_open(no_trail))

        return candidates

    for candidate in attempt_repairs(text):
        try:
            return json.loads(candidate)
        except json.JSONDecodeError:
            continue

    raise ValueError(f"All JSON repair attempts failed. First 200 chars: {text[:200]}")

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


def _run_agent4_call(llm, prompt_text, label):
    """Run one Agent 4 sub-call with parse + repair + retry."""
    res, log_entry = track_llm_call(llm, prompt_text, label)
    for attempt in range(2):
        try_text = res.content if attempt == 0 else None
        if attempt == 1:
            print(f"{label} JSON parse failed — retrying with JSON-fix prompt")
            fix_prompt = (
                "The following text is supposed to be valid JSON but has syntax errors. "
                "Output ONLY the corrected, valid JSON object with no explanation, "
                "no markdown fences, and no extra text.\n\n"
                + res.content[:14000]
            )
            try:
                fix_res = llm.invoke(fix_prompt)
                try_text = fix_res.content
            except Exception as fe:
                print(f"{label} JSON-fix call failed: {fe}")
                break
        try:
            data = parse_robust_json(try_text)
            if attempt == 1:
                print(f"{label} JSON recovered on retry.")
            return data, log_entry
        except Exception as e:
            print(f"{label} parse attempt {attempt+1} failed: {e}")
    print(f"{label}: all parse attempts failed.")
    return {}, log_entry


def agent4_scoring_clustering(state):
    print("--- AGENT 4: Scoring & Clustering Analyst ---")
    llm = get_agent_llm(state, "agent4")

    ind_data = json.dumps(state["extracted_industry_data"])
    brand_data = json.dumps(state["extracted_brand_data"])

    # Trim inputs to safe sizes to prevent bloating the input context
    if len(ind_data) > 60000:   ind_data   = ind_data[:60000]   + "...]"
    if len(brand_data) > 60000: brand_data = brand_data[:60000] + "...}"

    groq_delay = "groq" in state.get("llm_providers", {}).get("agent4", "gemini").lower()
    if groq_delay:
        time.sleep(8)

    # ─────────────────────────────────────────────────────────────────────────
    # SHARED RULES block (injected into both sub-prompts)
    # ─────────────────────────────────────────────────────────────────────────
    SHARED_RULES = f"""
    You are a Lead Market Research Analyst for the {state['industry']} industry.
    Brands in scope: {state['brands']}.

    SCORING RULES:
    1. TREND SCORE (1-100): Topic Frequency + Growth Rate + Source Diversity + Brand Participation.
    2. MOMENTUM: Low / Medium / High / Explosive  (based on mention growth, velocity, media pickup).
    3. CONFIDENCE %: Source credibility 35%, Topic consistency 25%, Cross-platform 25%, Evidence depth 15%.
    4. GROWTH RATE: If Week_1=0 output "N/A". Use realistic values like "+45%" or "-20%". Never "+999%".
    5. COMPETITIVE SIGNALS: At least one per brand trend. If none found use [{{"competitor": "Broader Market", "signal": "General industry shift"}}].

    JSON RULES (NEVER VIOLATE):
    A. No unescaped " inside strings — rephrase or escape as \\".
    B. No trailing commas before ] or }}.
    C. Never truncate — close every {{ and [ you open.
    D. Output ONLY raw valid JSON, no markdown fences, no extra text.
    """

    # ─────────────────────────────────────────────────────────────────────────
    # SUB-CALL A: Industry Trends only  (~20-25k output tokens)
    # ─────────────────────────────────────────────────────────────────────────
    PROMPT_A = SHARED_RULES + f"""
    TASK: Analyze the industry data below. Output EXACTLY 10 top industry trends.

    Industry Data:
    {ind_data}

    OUTPUT FORMAT — output ONLY this JSON object, nothing else:
    {{
      "industry_trends": [
        {{
          "trend_name": "String",
          "trend_score": 85,
          "strategic_category": "String",
          "short_description": "String — max 2 sentences",
          "why_trending": "String — max 2 sentences",
          "momentum_indicator": "Low/Medium/High/Explosive",
          "week_by_week_momentum": {{"Week_1": 0, "Week_2": 0, "Week_3": 0, "Week_4": 0}},
          "confidence_score_percent": 90,
          "supporting_sources": [{{"url": "String", "date": "YYYY-MM-DD", "source_name": "String"}}],
          "impact_analysis": {{
             "Identify": ["String"],
             "Motive": ["String"],
             "Perception": {{"Positive": ["String"], "Negative": ["String"], "Neutral": ["String"]}},
             "Attributes": ["String — max 8 items"],
             "Channel_Distribution": {{"News": "100%", "Twitter/X": "0%", "Blogs": "0%", "Forums": "0%", "Other": "0%"}},
             "Timeline": [{{"date": "YYYY-MM-DD", "event": "String — max 8 words"}}]
          }},
          "emerging_trend_data": {{
             "growth_rate_percent": "String",
             "early_signal": "Declining/Stable/Emerging",
             "radar_metrics": {{"growth_rate": 8, "industry_coverage": 5, "consumer_interest": 7, "brand_adoption": 4}}
          }}
        }}
      ]
    }}
    """

    print("  Agent 4A: Generating industry trends...")
    data_a, log_a = _run_agent4_call(llm, PROMPT_A, "Agent 4A (Industry Trends)")

    # ─────────────────────────────────────────────────────────────────────────
    # SUB-CALL B: Brand Trends + Competitive Analysis  (~20-30k output tokens)
    # ─────────────────────────────────────────────────────────────────────────
    PROMPT_B = SHARED_RULES + f"""
    TASK: Analyze the brand data below. For each brand output EXACTLY 4 trends.
    Also produce competitive_analysis, global_signals, and strategic_recommendations.

    Brand Data:
    {brand_data}

    OUTPUT FORMAT — output ONLY this JSON object, nothing else:
    {{
      "brand_trends": {{
        "BrandName": {{
          "trends": [
            {{
              "trend_name": "String",
              "what": "String — max 2 sentences",
              "why": "String — max 1 sentence",
              "so_what": "String — max 1 sentence",
              "now_what": "String — max 1 sentence",
              "supporting_sources": [{{"url": "String", "date": "YYYY-MM-DD", "source_name": "String"}}],
              "competitive_signals": [{{"competitor": "String", "signal": "String"}}],
              "risks": ["String — max 3 items"],
              "opportunities": ["String — max 3 items"]
            }}
          ],
          "brand_competency_matrix": {{"Innovation": 8, "Market Presence": 9, "Resilience": 7}},
          "brand_sentiment_counts": {{"Positive": 3, "Neutral": 1, "Negative": 0}},
          "brand_category_focus": {{"Product Innovation": 2, "Technology": 1}}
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
    """

    print("  Agent 4B: Generating brand trends + competitive analysis...")
    data_b, log_b = _run_agent4_call(llm, PROMPT_B, "Agent 4B (Brand Trends)")

    # ─────────────────────────────────────────────────────────────────────────
    # Merge both halves into one combined scored_trends object
    # ─────────────────────────────────────────────────────────────────────────
    merged = {}
    merged["industry_trends"] = data_a.get("industry_trends", [])
    merged["brand_trends"] = data_b.get("brand_trends", {})
    merged["competitive_analysis"] = data_b.get("competitive_analysis", {})
    merged["global_signals"] = data_b.get("global_signals", {})
    merged["strategic_recommendations"] = data_b.get("strategic_recommendations", {})

    combined_log = log_a
    combined_log["agent"] = "Agent 4 (Scoring Module)"
    combined_log["output_tokens"] = log_a.get("output_tokens", 0) + log_b.get("output_tokens", 0)
    combined_log["time_taken"] = log_a.get("time_taken", 0) + log_b.get("time_taken", 0)

    return {"scored_trends": merged, "run_logs": [combined_log]}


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
    * [Theme 1 — most important emerging trend name]
    * [Theme 2]
    * [Theme 3]
    * [Theme 4]
    * [Theme 5]

    # 2. Industry Trend Landscape
    [RENDER_CHART: All-In-One Executive Hook]

    # 3. Top Industry Trends
    (For each trend in industry_trends, format exactly like this):
    
    ### Trend: [trend_name]
    **Trend Score:** [trend_score]/100

    | Score Component | Score | Max | Basis |
    | :--- | :--- | :--- | :--- |
    | Topic Frequency | [compute: min(total_weekly_mentions * 7, 30)] | 30 | Total weekly mentions in data |
    | Growth Rate | [compute: 25 if growth>100%, 18 if growth>0%, 10 if 0%, 5 if N/A] | 25 | growth_rate_percent field |
    | Source Diversity | [compute: min(source_count * 8, 25)] | 25 | Number of supporting sources |
    | Brand Participation | [compute: trend_score minus above three, min 0] | 20 | Brands actively participating |
    | **Total** | **[trend_score]** | **100** | |

    **Trend Summary:** [short_description]
    **Why It's Trending:** [why_trending]
    
    **Momentum Indicator:** Trend Growth: [momentum_indicator]
    *(Scale: Low / Medium / High / Explosive)*

    | Momentum Factor | Observed |
    | :--- | :--- |
    | Mention Growth (W1→W4) | [Week_4 vs Week_1 trend, e.g. +3 mentions] |
    | Velocity Change | [peak week vs average, e.g. Week 4 = 3x avg] |
    | Media Pickup | [number of sources covering this trend] |
    
    | Week | Mentions |
    | :--- | :--- |
    | Week 1 | [Week_1] |
    | Week 2 | [Week_2] |
    | Week 3 | [Week_3] |
    | Week 4 | [Week_4] |

    **Confidence Score:** [confidence_score_percent]%

    | Confidence Factor | Weight | Contribution | Rationale |
    | :--- | :--- | :--- | :--- |
    | Source Credibility | 35% | [confidence_score_percent * 0.35, rounded]% | [e.g. reputable news outlets] |
    | Topic Consistency | 25% | [confidence_score_percent * 0.25, rounded]% | [consistent across sources] |
    | Cross-Platform Presence | 25% | [confidence_score_percent * 0.25, rounded]% | [e.g. News only = lower, multi-channel = higher] |
    | Evidence Depth | 15% | [confidence_score_percent * 0.15, rounded]% | [number and quality of evidence points] |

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

    **Evidence Sources:**

    | Source | Date | Link |
    | :--- | :--- | :--- |
    | [Source Name from supporting_sources] | [Date] | [URL] |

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

    [RENDER_CHART: Trend Timeline]

    # 7. Risk & Opportunity Signals
    **Risk Signals**
    
    | Risk | Severity |
    | :--- | :--- |
    | [Risk] | [Severity] |
    
    **Opportunity Signals**
    
    | Opportunity | Impact |
    | :--- | :--- |
    | [Opportunity] | [Impact] |

    [RENDER_CHART: Risk vs Opportunity Matrix]
    [RENDER_CHART: Sentiment Distribution]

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
    print("--- AGENT 8: Executive Strategic Consultant ---")
    llm = get_agent_llm(state, "agent8", temperature=0.3)
    
    scored = json.dumps(state.get("scored_trends", {}))
    brands_str = ', '.join(state.get('brands', []))
    industry = state.get('industry', 'the industry')
    days_back = state.get('days_back', 30)
    
    prompt = textwrap.dedent(f"""
    You are a Senior Partner at a top-tier global strategy consulting firm (McKinsey / BCG level).
    Your client is the CEO of a company operating in the {industry} sector.
    Brands under analysis: {brands_str}.
    Analysis window: Last {days_back} days.

    You have received the following structured market intelligence JSON produced by your research team:
    {scored}

    TASK: Produce a premium "Executive Strategic Consulting Addendum" in Markdown.
    This is a SEPARATE document from the trend report. It elevates the raw data into CEO-level strategy.
    Be direct, commercial, and insightful. Use precise numbers and data from the JSON. Do NOT hallucinate.

    REQUIRED OUTPUT FORMAT (use exactly these section headers):

    # Executive Consulting Report

    ## 1. Strategic Situation Assessment
    Write a crisp 2-3 paragraph executive overview of where the industry stands RIGHT NOW.
    What is the most important thing the CEO needs to know immediately?

    ## 2. Competitive Benchmarking
    Build a precise comparison table of all brands on key dimensions:

    | Brand | Innovation Score | Market Presence | Resilience | Sentiment (Pos/Neg) | Share of Voice | Key Strength | Critical Gap |
    | :--- | :---: | :---: | :---: | :--- | :---: | :--- | :--- |
    [Fill from brand_competency_matrix and brand_sentiment_counts. Be precise.]

    Then write 1-2 paragraphs: who is winning, who is falling behind and why.

    ## 3. SWOT Synthesis (Industry-Level)
    | Dimension | Insight | Evidence from Data |
    | :--- | :--- | :--- |
    | **Strength** | [Key strength observed] | [Specific trend/brand data point] |
    | **Weakness** | [Key weakness observed] | [Specific trend/brand data point] |
    | **Opportunity** | [Key opportunity] | [From global_opportunity_signals] |
    | **Threat** | [Key threat] | [From global_risk_signals] |

    ## 4. Strategic Priority Matrix
    Rank the top 5 strategic actions by Impact vs. Effort:

    | Priority | Action | Impact | Effort | Time Horizon | Lead Brand |
    | :---: | :--- | :--- | :--- | :--- | :--- |
    | 1 | [Action] | High/Med/Low | High/Med/Low | Immediate/90d/6m/1yr | [Brand] |
    [Fill 5 rows based on opportunities and trends from the data]

    ## 5. Market White-Space: The Untapped Opportunity
    Identify the single biggest gap in the market that NO brand is currently capturing well.
    - **What is the gap?** [Describe it precisely]
    - **Why is it available?** [What barriers have prevented capture so far?]
    - **Who is best positioned to capture it?** [Which brand and why, based on their competency matrix]
    - **Estimated value?** [Describe relative market impact]

    ## 6. The 90-Day Attack Plan
    A concrete week-by-week tactical roadmap for the leading brand to act immediately:

    | Week | Focus Area | Specific Action | Expected Outcome |
    | :--- | :--- | :--- | :--- |
    | Week 1-2 | [Area] | [Concrete action] | [Measurable result] |
    | Week 3-4 | [Area] | [Concrete action] | [Measurable result] |
    | Week 5-6 | [Area] | [Concrete action] | [Measurable result] |
    | Week 7-8 | [Area] | [Concrete action] | [Measurable result] |
    | Week 9-10 | [Area] | [Concrete action] | [Measurable result] |
    | Week 11-12 | [Area] | [Concrete action] | [Measurable result] |

    ## 7. Risk-Adjusted Investment Signals
    | Signal | Severity | Recommended Response | Urgency |
    | :--- | :--- | :--- | :--- |
    [List top 4 risks from global_risk_signals with specific, actionable responses]

    ## 8. The One Thing
    End with ONE powerful paragraph — the single most important strategic decision the CEO must make in the next 30 days. Be bold, direct, and specific. Back it with data from the JSON.

    DATA:
    {scored}
    """)
    
    res, log_entry = track_llm_call(llm, prompt, "Agent 8 (Strategic Consultant)")
    return {"consulting_addendum": res.content, "run_logs": [log_entry]}
