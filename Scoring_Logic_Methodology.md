# Algorithmic & Scoring Logic Methodology

This document outlines the logical framework governing the AI's ability to extract, validate, and score the intelligence it receives from raw, unstructured web data. The system utilizes deterministic calculations inside the LLM prompt instructions to derive quantitative metrics, removing the subjective "black box" nature of standard AI generation.

---

## 1. Trend Detection Methodology (Agent 3 - Gatekeeping)

Traditional LLM summarization often suffers from hallucination and "summarization drift" (where the AI invents information that sounds plausible but doesn't exist in the source).

To solve this, **Agent 3 (Gatekeeping/Extractor)** implements a rigorous fact-checking and validation layer:
*   **Exact Link Mapping**: The agent is structurally forbidden from extracting an event or trend if it cannot definitively attach an exact source URL directly from the provided raw input string to the extracted fact.
*   **Deduplication via Merging**: When multiple news APIs report on the same event (e.g., "Company X acquires Company Y"), the agent merges the narrative summary. However, it preserves all the distinct `url` strings in a "Validated Source Links" array. This prevents the output report from becoming bloated with repeated headlines.
*   **Geographic Exclusion**: Agent 3 is the filter parameter. It enforces a strict Geographic boundary against the articles. If an article explicitly targets a region outside the user's defined Geography, it is discarded immediately before moving down the pipeline.

---

## 2. Momentum Scoring Logic

The **Momentum Indicator (Scale: 1-10)** is designed to quantify the *velocity* and *recency* of a specific trend. It measures whether an event is breaking news, rapidly escalating, or gradually fading into irrelevance over a selected time horizon.

**The Formula:**
Agent 4 (Scoring Analyst) evaluates the specific `published_date` strings inside the "Validated Source Links" array for a given clustered trend.
1.  **High Momentum (8-10)**: If >50% of the articles supporting the trend were published within the last 7 days. This signals breaking, high-velocity intelligence requiring immediate executive attention.
2.  **Moderate Momentum (6-7)**: If the dates are distributed evenly across a 14-day or 30-day window. This signifies a sustained, ongoing strategic movement.
3.  **Low Momentum (3-5)**: If the majority of the source dates are older than 14-days. This indicates the trend has plateaued or is a historical artifact.

*Note*: Anything falling below a baseline relevance score of 6 in the raw extraction phase is physically discarded by Agent 4 and never reaches the final Markdown report.

---

## 3. Confidence Scoring Logic

The **Confidence Score (Percentage: 0-100%)** quantifies the *veracity* and *consensus* of a trend. A single article from an obscure blog has very low confidence. An event reported by Forbes, Reuters, and Bloomberg simultaneously has irrefutable high confidence.

**The Formula:**
Agent 4 evaluates the length of the distinct `url` array tied to the extracted event.
1.  **Very High Confidence (85% - 100%)**: The trend is backed by 3 or more structurally distinct, valid URLs. This indicates a massive market consensus or highly visible strategic move.
2.  **Moderate Confidence (70% - 84%)**: The trend is corroborated by 2 distinct URLs.
3.  **Low Confidence (50% - 69%)**: The trend is supported by only a single URL. This typically represents "rumor-level" intelligence, a leaked PR draft, or an isolated perspective. The system flags this so the human reader can apply the necessary skepticism.
