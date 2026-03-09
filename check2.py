import urllib.request
import json
import logging

resp = urllib.request.urlopen('http://127.0.0.1:8000/api/history')
runs = json.loads(resp.read())['runs']

r_id = runs[0]["_id"]
full_resp = urllib.request.urlopen(f'http://127.0.0.1:8000/api/history/{r_id}')
full = json.loads(full_resp.read())

logs = full.get("agent_logs", [])
for log in logs:
    ag = log.get("agent", "")
    res = log.get("response_snippet", "")
    print("Agent:", ag, "response len:", len(str(res)))
