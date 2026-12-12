#!/usr/bin/env python3
"""CI only, read-only: asks App Store Connect what became of the last uploads (processing, rejected and why, ready).

Needs API_KEY_ID, API_ISSUER_ID, API_KEY_P8_BASE64 and PyJWT[crypto]. Prints only versions and states: the log is public.
"""
import base64, json, os, time, urllib.error, urllib.parse, urllib.request

import jwt

now = int(time.time())
token = jwt.encode({"iss": os.environ["API_ISSUER_ID"], "iat": now, "exp": now + 600, "aud": "appstoreconnect-v1"},
                   base64.b64decode(os.environ["API_KEY_P8_BASE64"]), algorithm="ES256", headers={"kid": os.environ["API_KEY_ID"]})


def get(path, **query):
    url = f"https://api.appstoreconnect.apple.com/v1/{path}?{urllib.parse.urlencode(query)}"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})) as answer:
            return json.load(answer)
    except urllib.error.HTTPError as error:
        details = json.loads(error.read() or b"{}").get("errors", [])
        print(path.split("/")[-1], "HTTP", error.code, [e.get("detail") for e in details])
        return {"data": []}


app = get("apps", **{"filter[bundleId]": "com.modagir.app"})["data"][0]["id"]
print("UPLOADS")
for item in get(f"apps/{app}/buildUploads", limit=6, sort="-uploadedDate")["data"]:
    a = item["attributes"]
    print(" ", a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("uploadedDate"), json.dumps(a.get("state"), ensure_ascii=False))
print("BUILDS")
for item in get("builds", **{"filter[app]": app, "sort": "-uploadedDate", "limit": 4})["data"]:
    a = item["attributes"]
    beta = get(f"builds/{item['id']}/buildBetaDetail")["data"] or {}
    print(" ", a["version"], a["uploadedDate"], a["processingState"], "encryption:", a["usesNonExemptEncryption"], (beta.get("attributes") if beta else None))

# Crash reports testers shared. Only the exception and the crashed thread are printed, never who sent it.
print("CRASHES")
for item in get(f"apps/{app}/betaFeedbackCrashSubmissions", limit=5, sort="-createdDate")["data"]:
    a = item["attributes"]
    print("==", a.get("createdDate"), a.get("deviceModel"), a.get("osVersion"))
    log = get(f"betaFeedbackCrashSubmissions/{item['id']}/crashLog")["data"]
    lines = ((log or {}).get("attributes", {}).get("logText") or "").splitlines()
    at = next((i for i, line in enumerate(lines) if "Crashed:" in line), None)
    for line in [x for x in lines if x.startswith(("Process", "Version", "OS Version", "Exception", "Termination", "Triggered"))] + (lines[at:at + 30] if at is not None else []):
        print("  ", line[:200])
