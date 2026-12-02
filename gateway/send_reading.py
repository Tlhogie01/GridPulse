"""Send one simulator or probe reading to GridPulse."""
import argparse
import json
import os
import sys
import uuid
from datetime import datetime, timezone
from urllib.parse import urlparse
from urllib.request import Request, urlopen

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url",required=True,help="HTTPS origin of GridPulse")
    parser.add_argument("--simulate",action="store_true",help="Send a test reading to a simulation gateway")
    parser.add_argument("--load",type=float,default=95)
    parser.add_argument("--temp",type=float,default=80)
    args=parser.parse_args()
    url=urlparse(args.url)
    if url.scheme!="https" or not url.hostname or url.username or url.password or url.query or url.fragment or url.path not in ("","/"):
        raise ValueError("Provide an HTTPS origin without a path, credentials, query or fragment")
    token=os.environ.get("GRIDPULSE_GATEWAY_TOKEN","")
    if len(token)!=64 or any(c not in "0123456789abcdef" for c in token):
        raise ValueError("Set GRIDPULSE_GATEWAY_TOKEN securely in the environment")
    if args.simulate:
        reading={"load":args.load,"temp":args.temp,"observed":datetime.now(timezone.utc).isoformat()}
    else:
        reading=json.load(sys.stdin)
    reading={k:reading[k] for k in ("load","temp","observed")}
    reading["messageId"]=str(uuid.uuid4())
    request=Request(args.url.rstrip("/")+"/api/sensor/readings",data=json.dumps(reading).encode(),
                    headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"},method="POST")
    with urlopen(request,timeout=10) as response:
        print(response.read().decode())

if __name__=="__main__":
    main()

