import urllib.request
import json
import logging

req = urllib.request.Request(
    'http://127.0.0.1:8000/api/run',
    data=json.dumps({
        "industry": "QSR",
        "brands": ["KFC"],
        "geography": "Global",
        "days_back": 30,
        "llm_providers": {
            "agent1": "gemini",
            "agent3": "gemini",
            "agent4": "gemini",
            "agent5": "gemini"
        }
    }).encode('utf-8'),
    headers={'Content-Type': 'application/json'}
)

print("Starting run...")
try:
    with urllib.request.urlopen(req) as resp:
        for chunk in resp:
            line = chunk.decode('utf-8').strip()
            if line:
                if line.startswith("data: "):
                    data = json.loads(line[6:])
                    print("Received chunk type:", data.get("type"))
                    if data.get("type") == "complete":
                        print("final_report len:", len(data.get("final_report", "")))
                        print("consulting_addendum len:", len(data.get("consulting_addendum", "")))
                        print("scored_trends_keys:", data.get("scored_trends", {}).keys())
except Exception as e:
    import traceback
    traceback.print_exc()
