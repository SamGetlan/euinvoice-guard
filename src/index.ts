import { Hono } from "hono";
import { cors } from "hono/cors";
import { generateUblXml } from "./generator.js";
import { validateEuVatId, validateIban } from "./identifiers.js";
import { handleMcpRequest } from "./mcp.js";
import { buildOpenApiSpec } from "./openapi.js";
import { parseInvoiceXml } from "./parser.js";
import type { ComplianceProfile, GenerateInvoiceInput } from "./types.js";
import { EUINVOICE_SEO_PAGES, renderLandingHtml, renderSitemapXml } from "./ui.js";
import { validateInvoiceXml } from "./validator.js";

export interface Env {
  APP_NAME?: string;
  RAPIDAPI_URL?: string;
  PUBLIC_DEMO_ENABLED?: string;
  RAPIDAPI_PROXY_SECRET?: string;
  ADMIN_API_KEY?: string;
}

const app = new Hono<{ Bindings: Env }>();

const demoBuckets = new Map<string, { count: number; resetAt: number }>();
function checkDemoRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = demoBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    demoBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 10) return false;
  entry.count += 1;
  return true;
}

app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "X-RapidAPI-Key", "X-RapidAPI-Host", "X-RapidAPI-Proxy-Secret", "X-API-Key"],
  })
);

app.use("/v1/*", async (c, next) => {
  const proxySecret = c.env?.RAPIDAPI_PROXY_SECRET;
  const adminKey = c.env?.ADMIN_API_KEY;
  if (!proxySecret && !adminKey) return next();

  const incomingProxy = c.req.header("x-rapidapi-proxy-secret");
  const incomingAdmin = c.req.header("x-api-key") ?? c.req.header("authorization")?.replace(/^Bearer\s+/i, "");

  const ok =
    Boolean(proxySecret && incomingProxy === proxySecret) ||
    Boolean(adminKey && incomingAdmin === adminKey);

  if (!ok) {
    return c.json(
      {
        error: "Unauthorized. Subscribe on RapidAPI or provide a valid X-API-Key header.",
        docs: c.env?.RAPIDAPI_URL ?? "https://rapidapi.com",
      },
      401
    );
  }
  return next();
});

function parseProfile(raw?: string): ComplianceProfile {
  const lower = (raw ?? "en16931").toLowerCase();
  if (lower === "peppol" || lower === "xrechnung" || lower === "en16931") {
    return lower;
  }
  throw new Error(`Unsupported profile "${raw}". Use en16931, peppol, or xrechnung.`);
}

async function extractXmlPayload(c: { req: { header: (k: string) => string | undefined; text: () => Promise<string>; json: <T>() => Promise<T>; query: (k: string) => string | undefined } }): Promise<{ xml: string; profile: ComplianceProfile }> {
  const ct = (c.req.header("content-type") ?? "").toLowerCase();
  if (ct.includes("application/json")) {
    const body = await c.req.json<{ xml?: string; profile?: string }>();
    return {
      xml: String(body.xml ?? ""),
      profile: parseProfile(body.profile ?? c.req.query("profile")),
    };
  }
  const xml = await c.req.text();
  return {
    xml,
    profile: parseProfile(c.req.query("profile")),
  };
}

for (const pagePath of Object.keys(EUINVOICE_SEO_PAGES)) {
  app.get(pagePath, (c) => {
    const origin = new URL(c.req.url).origin;
    return c.html(renderLandingHtml(c.env?.RAPIDAPI_URL ?? "https://rapidapi.com", origin, pagePath));
  });
}

app.get("/sitemap.xml", (c) => {
  const origin = new URL(c.req.url).origin;
  return c.body(renderSitemapXml(origin), 200, { "Content-Type": "application/xml; charset=utf-8" });
});

app.get("/health", (c) =>
  c.json({
    status: "ok",
    service: c.env?.APP_NAME ?? "EU E-Invoice Guard API",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  })
);

app.get("/openapi.json", (c) => c.json(buildOpenApiSpec(new URL(c.req.url).origin)));

app.get("/robots.txt", (c) => {
  const origin = new URL(c.req.url).origin;
  return c.text(`User-agent: *\nAllow: /\nDisallow: /v1/\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`);
});

app.get("/api/demo/tax-id", (c) => {
  const ip = c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for") ?? "local";
  if (!checkDemoRateLimit(ip)) {
    return c.json({ error: "Demo rate limit reached. Get a free API key on RapidAPI." }, 429);
  }
  const iban = c.req.query("iban");
  const vatId = c.req.query("vat_id");
  if (!iban && !vatId) {
    return c.json({ error: "Provide iban or vat_id" }, 400);
  }
  const out: Record<string, unknown> = {};
  if (iban) out["iban"] = validateIban(iban);
  if (vatId) out["vat_id"] = validateEuVatId(vatId);
  return c.json(out);
});

app.post("/api/demo/validate", async (c) => {
  if (c.env?.PUBLIC_DEMO_ENABLED === "false") {
    return c.json({ error: "Public demo is disabled." }, 403);
  }
  const ip = c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for") ?? "local";
  if (!checkDemoRateLimit(ip)) {
    return c.json({ error: "Demo rate limit reached (10 checks/min). Get a free API key on RapidAPI." }, 429);
  }
  try {
    const { xml, profile } = await extractXmlPayload(c);
    if (!xml.trim()) return c.json({ error: "XML content is required" }, 400);
    return c.json(validateInvoiceXml(xml, profile));
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : "Validation error" }, 400);
  }
});

app.post("/v1/validate", async (c) => {
  try {
    const { xml, profile } = await extractXmlPayload(c);
    if (!xml.trim()) return c.json({ error: "XML payload is required" }, 400);
    return c.json(validateInvoiceXml(xml, profile));
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : "Validation error" }, 400);
  }
});

app.post("/v1/parse", async (c) => {
  try {
    const { xml } = await extractXmlPayload(c);
    const parsed = parseInvoiceXml(xml);
    if (!parsed.invoice) {
      return c.json({ error: parsed.xmlError ?? "Failed to parse XML invoice" }, 400);
    }
    return c.json(parsed.invoice);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : "Parse error" }, 400);
  }
});

app.post("/v1/generate/ubl", async (c) => {
  try {
    const input = (await c.req.json()) as GenerateInvoiceInput;
    const result = generateUblXml(input);
    return c.json(result);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : "Failed to generate UBL XML" }, 400);
  }
});

app.get("/v1/validate/tax-id", (c) => {
  const iban = c.req.query("iban");
  const vatId = c.req.query("vat_id");
  if (!iban && !vatId) {
    return c.json({ error: "Provide at least one query parameter: iban or vat_id" }, 400);
  }
  const out: Record<string, unknown> = {};
  if (iban) out["iban"] = validateIban(iban);
  if (vatId) out["vat_id"] = validateEuVatId(vatId);
  return c.json(out);
});

app.post("/mcp", async (c) => {
  const adminKey = c.env?.ADMIN_API_KEY;
  if (adminKey) {
    const incoming = c.req.header("x-api-key") ?? c.req.header("authorization")?.replace(/^Bearer\s+/i, "");
    if (incoming !== adminKey) {
      return c.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized" } }, 401);
    }
  }
  try {
    const body = (await c.req.json()) as Record<string, unknown>;
    return c.json(await handleMcpRequest(body));
  } catch {
    return c.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
});

export default app;
