import os
import sys
import time
import warnings

warnings.filterwarnings(
    "ignore",
    message=r"urllib3 v2 only supports OpenSSL 1\.1\.1\+",
)

try:
    import requests
except ImportError:
    requests = None

BASE_URL = "https://www.encelade.ai/api/public/v1"
POLL_INTERVAL_SEC = 15
MAX_WAIT_SEC = 600
REQUEST_TIMEOUT_SEC = 60

MOCK_RESEARCH = """NovaTech - quick notes, do not ship

ARR: $2.4M (Q3), up from 780K, burn ~ 310k/mo, team size 14 (was 9 in Jan)
founders ex-Stripe + ex-Palantir, met at...
TAM somewhere between 8B and 22B depending on who you ask (Gartner vs internal)
vs. Lattice, Rippling, some new YC co "Framepoint"?
Seed 4.2M led by Accel, bridge 1.1M from existing, Series A rumored Q2
signed Brex pilot (!!), lost Notion in POC, Ramp expansion doubled seats
pivot from "HRIS" framing to "workforce graph" is working - outbound reply rate 2.3x since message change
need to confirm headcount number w/ Ana before Monday
"""

SECTIONS = [
    "Company snapshot and mission",
    "Traction and key metrics",
    "Market opportunity and positioning",
    "Competitive landscape",
    "Funding history and the ask",
    "Team and what's next",
]

FAILURE_STATUSES = {"failed", "canceled"}


def build_payload():
    brief = (
        "NovaTech investor update. Cover: "
        + "; ".join(SECTIONS)
        + ".\n\nRaw research notes:\n"
        + MOCK_RESEARCH
    )
    return {"brief": brief, "audience": "Investors", "pageCount": "auto"}


def exit_with_error(message):
    print(f"[x] {message}", file=sys.stderr)
    raise SystemExit(1)


def format_elapsed(seconds):
    minutes, remainder = divmod(seconds, 60)
    return f"{minutes:02d}:{remainder:02d}"


def parse_json(response):
    try:
        return response.json()
    except ValueError as exc:
        raise RuntimeError(
            f"Expected JSON from {response.request.method} {response.url}, got: {response.text[:200]}"
        ) from exc


def response_error_message(response, payload):
    if isinstance(payload, dict):
        for key in ("error", "message", "detail"):
            value = payload.get(key)
            if isinstance(value, str) and value.strip():
                return value.strip()

    text = response.text.strip()
    if text:
        return text[:200]

    return f"HTTP {response.status_code}"


def request_json(method, url, api_key, *, json_body=None):
    if requests is None:
        raise RuntimeError(
            "Missing dependency: requests. Run `pip install -r requirements.txt` first."
        )

    response = requests.request(
        method,
        url,
        headers={
            "Content-Type": "application/json",
            "x-api-key": api_key,
        },
        json=json_body,
        timeout=REQUEST_TIMEOUT_SEC,
    )
    payload = parse_json(response)

    if response.status_code >= 400:
        message = response_error_message(response, payload)
        raise RuntimeError(f"{method} {url} failed ({response.status_code}): {message}")

    return payload


def start_generation(api_key):
    response = request_json(
        "POST", f"{BASE_URL}/generation/runs", api_key, json_body=build_payload()
    )
    run_id = response.get("runId")
    if not isinstance(run_id, str) or not run_id.strip():
        raise RuntimeError("POST /generation/runs succeeded but did not return a runId.")
    return run_id.strip()


def describe_failure(run):
    error = run.get("error")
    if isinstance(error, dict):
        return f"Generation {run.get('status')} at {error.get('stage')}: {error.get('code')}"
    return f"Generation {run.get('status')}."


def poll_until_done(api_key, run_id):
    start_time = time.monotonic()

    while True:
        elapsed = int(time.monotonic() - start_time)
        if elapsed >= MAX_WAIT_SEC:
            raise TimeoutError(
                f"Timed out after {MAX_WAIT_SEC} seconds waiting for the deck."
            )

        time.sleep(POLL_INTERVAL_SEC)
        elapsed = int(time.monotonic() - start_time)
        run = request_json("GET", f"{BASE_URL}/generation/runs/{run_id}", api_key)
        status = str(run.get("status", "unknown"))
        print(f"  [{format_elapsed(elapsed)}] status={status}")

        if status == "done":
            link = run.get("link")
            if not isinstance(link, str) or not link.strip():
                raise RuntimeError("The run is done but returned no link.")
            return link.strip()

        if status in FAILURE_STATUSES:
            raise RuntimeError(describe_failure(run))


def main():
    api_key = os.environ.get("ENCELADE_API_KEY")
    if not api_key:
        exit_with_error(
            "Missing ENCELADE_API_KEY. Export it in your shell and try again."
        )

    if requests is None:
        exit_with_error(
            "Missing dependency: requests. Run `pip install -r requirements.txt` first."
        )

    print("-> Packaging research notes about NovaTech...")
    print("-> Sending to Encelade (POST /generation/runs)...")

    try:
        run_id = start_generation(api_key)
        print(f"[ok] Run started: {run_id}")
        print("-> Polling for completion (up to 10 min)...")
        deck_url = poll_until_done(api_key, run_id)
    except TimeoutError as exc:
        exit_with_error(str(exc))
    except requests.RequestException as exc:
        exit_with_error(f"Network request failed: {exc}")
    except Exception as exc:
        exit_with_error(str(exc))

    print(f"[ok] Deck ready: {deck_url}")


if __name__ == "__main__":
    main()
