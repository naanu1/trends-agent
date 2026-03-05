import requests
import json
import time
from datetime import datetime, timedelta
from tavily import TavilyClient
from config import GNEWS_API_KEY, TAVILY_API_KEY

tavily_client = TavilyClient(api_key=TAVILY_API_KEY)

def get_date_ranges(days_back: int):
    today_dt = datetime.utcnow()
    past_dt = today_dt - timedelta(days=days_back)
    gnews_to = today_dt.strftime('%Y-%m-%dT%H:%M:%SZ')
    gnews_from = past_dt.strftime('%Y-%m-%dT%H:%M:%SZ')
    return gnews_from, gnews_to

def fetch_gnews_paginated(query, days_back, geography, max_pages=1):
    """Fetches VOLUME data from GNews."""
    all_articles = []
    total_estimated = 0
    gnews_from, gnews_to = get_date_ranges(days_back)
    
    for page in range(1, max_pages + 1):
        print(f"  -> [GNews] Fetching page {page}/{max_pages} for: {query}")
        url = "https://gnews.io/api/v4/search"
        
        params = {
            "q": query, 
            "lang": "en", 
            "from": gnews_from, 
            "to": gnews_to,
            "max": 10, 
            "page": page, 
            "sortby": "publishedAt",
            "apikey": GNEWS_API_KEY
        }
        
        if geography and geography.lower() == "india":
            params["country"] = "in"
        elif geography and geography.lower() in ["us", "usa"]:
            params["country"] = "us"
        
        try:
            response = requests.get(url, params=params)
            if response.status_code != 200:
                print(f"     [!] GNews Error: {response.text}")
                break
                
            data = response.json()
            articles = data.get("articles", [])
            
            if page == 1:
                total_estimated = data.get("totalArticles", 0)
            
            if not articles:
                break 
                
            all_articles.extend(articles)
            time.sleep(1.2) 
            
        except Exception as e:
            print(f"     [!] Request failed: {e}")
            break
            
    return {"total_estimated_volume": total_estimated, "articles": all_articles}

def fetch_tavily_data(query, days_back):
    """Fetches DEEP TEXT from Tavily."""
    print(f"  -> [Tavily] Researching: {query}")
    try:
        response = tavily_client.search(
            query=query, search_depth="advanced", topic="news",
            days=days_back, max_results=5, include_raw_content=True
        )
        return response.get("results", [])
    except Exception as e:
        print(f"     [!] Tavily Error: {e}")
        return []
