import urllib.request
import json
import logging

resp = urllib.request.urlopen('http://127.0.0.1:8000/api/history')
runs = json.loads(resp.read())['runs']
if not runs:
    print("No runs found")
    exit()

r_id = runs[0]["_id"]
full_resp = urllib.request.urlopen(f'http://127.0.0.1:8000/api/history/{r_id}')
full = json.loads(full_resp.read())

print("RUN ID:", r_id)
print("Keys present:", full.keys())
print("final_report exists:", "final_report" in full, "length:", len(full.get("final_report", "")))
print("consulting_addendum exists:", "consulting_addendum" in full, "length:", len(full.get("consulting_addendum", "")))
print("scored_trends exists:", "scored_trends" in full, "type:", type(full.get("scored_trends")))
if "scored_trends" in full and isinstance(full["scored_trends"], dict):
    print("scored_trends keys:", full["scored_trends"].keys())
