import argparse, json, os, ssl, urllib.request, urllib.error, uuid
from datetime import datetime, timezone
p=argparse.ArgumentParser()
p.add_argument("--ca",required=True)
args=p.parse_args()
ctx=ssl.create_default_context(cafile=args.ca)
url="https://localhost:18443/api/sensor/readings"
token=os.environ["GRIDPULSE_GATEWAY_TOKEN"]
reading={"messageId":str(uuid.uuid4()),"observed":datetime.now(timezone.utc).isoformat(),"load":95,"temp":86}
def send(payload,key):
    req=urllib.request.Request(url,data=json.dumps(payload).encode(),headers={"Authorization":"Bearer "+key,"Content-Type":"application/json"},method="POST")
    with urllib.request.urlopen(req,context=ctx,timeout=10) as response:return json.load(response)
assert send(reading,token)["status"]=="accepted"
assert send(reading,token)["status"]=="already_received"
reading["load"]=96
try: send(reading,token)
except urllib.error.HTTPError as e: assert e.code==409
else: raise AssertionError("Modified replay accepted")
try: send(reading,"0"*64)
except urllib.error.HTTPError as e: assert e.code==401
else: raise AssertionError("Invalid credential accepted")
print("Verified TLS, simulated submission, replay protection and invalid credentials")

