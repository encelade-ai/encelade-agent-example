const BASE_URL = "https://www.encelade.ai/api/public/v1";
const POLL_INTERVAL_MS = 15_000;
const MAX_WAIT_MS = 600_000;
const REQUEST_TIMEOUT_MS = 60_000;

const MOCK_RESEARCH = `NovaTech - quick notes, do not ship

ARR: $2.4M (Q3), up from 780K, burn ~ 310k/mo, team size 14 (was 9 in Jan)
founders ex-Stripe + ex-Palantir, met at...
TAM somewhere between 8B and 22B depending on who you ask (Gartner vs internal)
vs. Lattice, Rippling, some new YC co "Framepoint"?
Seed 4.2M led by Accel, bridge 1.1M from existing, Series A rumored Q2
signed Brex pilot (!!), lost Notion in POC, Ramp expansion doubled seats
pivot from "HRIS" framing to "workforce graph" is working - outbound reply rate 2.3x since message change
need to confirm headcount number w/ Ana before Monday
`;

const SECTIONS = [
  "Company snapshot and mission",
  "Traction and key metrics",
  "Market opportunity and positioning",
  "Competitive landscape",
  "Funding history and the ask",
  "Team and what's next",
];

const FAILURE_STATUSES = new Set(["failed", "canceled"]);

type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

type JsonObject = { [key: string]: JsonValue };

type RunCreatedResponse = {
  runId?: string;
  projectPid?: string;
  status?: string;
};

type RunResponse = {
  status?: string;
  link?: string;
  error?: { stage: string; code: string } | null;
};

function buildPayload(): JsonObject {
  return {
    brief: `NovaTech investor update. Cover: ${SECTIONS.join("; ")}.\n\nRaw research notes:\n${MOCK_RESEARCH}`,
    audience: "Investors",
    pageCount: "auto",
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function exitWithError(message: string): never {
  console.error(`[x] ${message}`);
  process.exit(1);
}

function describeFailure(
  payload: JsonValue | undefined,
  fallback: string,
): string {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    for (const key of ["error", "message", "detail"]) {
      const value = payload[key];
      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }
    }
  }

  return fallback;
}

async function requestJson<T extends JsonObject>(
  method: "GET" | "POST",
  url: string,
  apiKey: string,
  body?: JsonObject,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method,
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const rawText = await response.text();
    let payload: JsonValue | undefined;

    if (rawText.trim()) {
      try {
        payload = JSON.parse(rawText) as JsonValue;
      } catch (error) {
        throw new Error(
          `Expected JSON from ${method} ${url}, got: ${rawText.slice(0, 200)}`,
        );
      }
    }

    if (!response.ok) {
      const detail = describeFailure(
        payload,
        rawText.trim() || `HTTP ${response.status}`,
      );
      throw new Error(
        `${method} ${url} failed (${response.status}): ${detail}`,
      );
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new Error(`Expected JSON object from ${method} ${url}.`);
    }

    return payload as T;
  } finally {
    clearTimeout(timeout);
  }
}

async function generate(apiKey: string): Promise<string> {
  const response = await requestJson<RunCreatedResponse>(
    "POST",
    `${BASE_URL}/generation/runs`,
    apiKey,
    buildPayload(),
  );
  const runId = response.runId;
  if (!runId) {
    throw new Error("POST /generation/runs succeeded but did not return a runId.");
  }
  return runId;
}

function describeRunFailure(run: RunResponse): string {
  if (run.error) {
    return `Generation ${run.status} at ${run.error.stage}: ${run.error.code}`;
  }
  return `Generation ${run.status}.`;
}

async function pollUntilDone(apiKey: string, runId: string): Promise<string> {
  const startTime = Date.now();

  while (true) {
    const elapsedMs = Date.now() - startTime;
    if (elapsedMs >= MAX_WAIT_MS) {
      throw new Error("Timed out after 600 seconds waiting for the deck.");
    }

    await sleep(POLL_INTERVAL_MS);

    const run = await requestJson<RunResponse>(
      "GET",
      `${BASE_URL}/generation/runs/${runId}`,
      apiKey,
    );
    const elapsedNow = Date.now() - startTime;
    const status = run.status ?? "unknown";
    console.log(`  [${formatElapsed(elapsedNow)}] status=${status}`);

    if (status === "done") {
      if (!run.link) {
        throw new Error("The run is done but returned no link.");
      }
      return run.link;
    }

    if (FAILURE_STATUSES.has(status)) {
      throw new Error(describeRunFailure(run));
    }
  }
}

async function main(): Promise<void> {
  const apiKey = process.env.ENCELADE_API_KEY;
  if (!apiKey) {
    exitWithError(
      "Missing ENCELADE_API_KEY. Export it in your shell and try again.",
    );
  }

  console.log("-> Packaging research notes about NovaTech...");
  console.log("-> Sending to Encelade (POST /generation/runs)...");

  const runId = await generate(apiKey);
  console.log(`[ok] Run started: ${runId}`);
  console.log("-> Polling for completion (up to 10 min)...");

  const deckUrl = await pollUntilDone(apiKey, runId);
  console.log(`[ok] Deck ready: ${deckUrl}`);
}

main().catch((error: unknown) => {
  if (error instanceof Error) {
    exitWithError(error.message);
  }

  exitWithError(String(error));
});
