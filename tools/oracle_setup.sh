#!/usr/bin/env bash
# Builds the local test oracle (never shipped): Swiss Ephemeris and PyJHora in tools/venv.
set -euo pipefail
cd "$(dirname "$0")"
[ -d venv ] || python3 -m venv venv
venv/bin/pip install -q pyswisseph==2.10.3.2 numpy pytz python-dateutil requests geocoder geopy timezonefinder
venv/bin/pip install -q --no-deps PyJHora==5.0.8.5
EPHE=$(venv/bin/python -I -c "import importlib.util,os;print(os.path.join(os.path.dirname(importlib.util.find_spec('jhora').origin),'data','ephe'))")
for f in sepl_18.se1 semo_18.se1 seas_18.se1; do
  [ -s "$EPHE/$f" ] || curl -sSfL -o "$EPHE/$f" "https://raw.githubusercontent.com/aloistr/swisseph/master/ephe/$f"
done
echo "oracle ready"
