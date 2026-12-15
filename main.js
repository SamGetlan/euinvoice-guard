import { Actor } from "apify";

await Actor.init();
const input = (await Actor.getInput()) || {};
const action = input.action || "validate";
const profile = input.profile || "en16931";

const API_BASE = (process.env.EUINVOICE_API_URL || "https://euinvoice-api.getlancreations.workers.dev").replace(/\/$/, "");
const API_KEY = process.env.EUINVOICE_API_KEY || "";

const headers = {
  "Content-Type": "application/json",
  ...(API_KEY ? { "X-API-Key": API_KEY } : {}),
};

let endpoint = "/v1/validate";
let payload = { xml: input.xml, profile };

if (action === "parse") {
  endpoint = "/v1/parse";
  payload = { xml: input.xml };
} else if (action === "generate_ubl") {
  endpoint = "/v1/generate/ubl";
  payload = input.invoiceJson || {};
}

const res = await fetch(`${API_BASE}${endpoint}`, {
  method: "POST",
  headers,
  body: JSON.stringify(payload),
});

const data = await res.json();
if (!res.ok) {
  throw new Error(data.error || `API request failed (${res.status})`);
}

await Actor.pushData(data, "invoice-processed");
await Actor.exit();
