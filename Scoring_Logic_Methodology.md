# Algorithmic & Scoring Methodology

Our intelligence platform aims to remove the "black box" nature of AI. Instead of just letting the LLM guess how important a trend is, we force it to calculate strict, deterministic scores based on the actual raw data it collected.

Here is exactly how the system calculates scores for the trends it discovers.

---

## 1. The Trend Score (Out of 100)
The overall Trend Score defines how dominant a trend currently is in the market. It is the sum of four calculated components:

1. **Topic Frequency (Max 30 points)** 
   * *What it measures*: Absolute volume.
   * *How it's scored*: Based on the total number of distinct mentions across the weeks evaluated. Higher mentions = higher score, capping at 30.

2. **Growth Rate (Max 25 points)**
   * *What it measures*: Acceleration. Is this trend exploding right now?
   * *How it's scored*: We look at the week-over-week percentage growth mathematically. Tripling in mentions gets top marks, while flatlining or declining trends receive minimal points.

3. **Source Diversity (Max 25 points)**
   * *What it measures*: Breadth of coverage.
   * *How it's scored*: Based purely on the number of unique, validated URLs supporting the trend. A trend reported by 10 different publishers scores much higher than a trend heavily reported by just 1 publisher.

4. **Brand Participation (Base 20 points)**
   * *What it measures*: Industry adoption.
   * *How it's scored*: Evaluates how actively the tracked competitive brands are involved in the trend. Note: If brand activity is exceptionally high, this value can technically exceed 20, pushing the total trend score to reflect intense competitive behavior.

---

## 2. Momentum Indicator
Rather than a number, Momentum is a categorical label that helps executives quickly gauge the velocity of a trend.

* **Explosive**: Massive week-over-week mention growth with rapid, wide-scale media pickup.
* **High**: Strong, consistent growth indicating a newly established standard or expanding strategic move.
* **Medium**: Steady mentions, representing mostly sustained, ongoing operations without rapid change.
* **Low**: Declining mentions indicating the trend is fading or was a short-lived occurrence.

---

## 3. Confidence Score (Percentage)
The Confidence Score tells the user how much they should trust the extracted intelligence. It proves veracity and consensus. It is calculated out of 100% using a weighted scale:

* **Source Credibility (35% Weight)**: Are the sources recognized, primary tier publishers, or obscure local blogs?
* **Topic Consistency (25% Weight)**: Do the various articles agree on the facts, or are there conflicting narratives?
* **Cross-Platform Presence (25% Weight)**: Is this being talked about in the news, on blogs, and on social channels, or is it isolated strictly to one medium?
* **Evidence Depth (15% Weight)**: Do the articles provide detailed data and quotes, or just passing mentions?

By forcing the AI to evaluate data across these specific rubrics, we guarantee the output is analytical, defensible, and actionable.
