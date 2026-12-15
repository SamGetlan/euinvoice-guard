import { generateUblXml } from "./generator.js";
import { validateEuVatId, validateIban } from "./identifiers.js";
import { parseInvoiceXml } from "./parser.js";
import type { ComplianceProfile, GenerateInvoiceInput } from "./types.js";
import { validateInvoiceXml } from "./validator.js";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const MCP_TOOLS = [
  {
    name: "validate_eu_invoice",
    description:
      "Validate a UBL 2.1 or UN/CEFACT CII (Factur-X/ZUGFeRD) XML e-invoice against EN 16931, Peppol BIS Billing 3.0, or German XRechnung 3.0 business rules, arithmetic totals, IBAN Mod-97, and EU VAT formats.",
    inputSchema: {
      type: "object",
      properties: {
        xml: { type: "string", description: "Raw UBL 2.1 or CII XML invoice content." },
        profile: {
          type: "string",
          enum: ["en16931", "peppol", "xrechnung"],
          description: "Compliance profile to enforce (default: en16931).",
        },
      },
      required: ["xml"],
    },
  },
  {
    name: "parse_eu_invoice",
    description: "Parse UBL 2.1 or Factur-X/CII XML into clean normalized JSON.",
    inputSchema: {
      type: "object",
      properties: {
        xml: { type: "string", description: "Raw XML e-invoice string." },
      },
      required: ["xml"],
    },
  },
  {
    name: "generate_ubl_invoice",
    description:
      "Generate a compliant UBL 2.1 / Peppol BIS 3.0 / XRechnung 3.0 XML invoice from clean JSON and auto-validate it.",
    inputSchema: {
      type: "object",
      properties: {
        invoice: {
          type: "object",
          description: "Structured invoice object matching GenerateInvoiceInput schema.",
        },
      },
      required: ["invoice"],
    },
  },
  {
    name: "validate_iban_and_vat",
    description: "Validate an IBAN (ISO 13616 Mod-97 checksum) and/or European VAT ID format.",
    inputSchema: {
      type: "object",
      properties: {
        iban: { type: "string" },
        vat_id: { type: "string" },
      },
    },
  },
];

export async function handleMcpRequest(body: JsonRpcRequest): Promise<Record<string, unknown>> {
  const id = body.id ?? null;
  const method = body.method ?? "";

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "euinvoice-guard-mcp", version: "1.0.0" },
      },
    };
  }

  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
  }

  if (method === "tools/call") {
    const params = body.params ?? {};
    const name = String(params["name"] ?? "");
    const args = (params["arguments"] ?? {}) as Record<string, unknown>;

    try {
      if (name === "validate_eu_invoice") {
        const xml = String(args["xml"] ?? "");
        const profile = (args["profile"] as ComplianceProfile | undefined) ?? "en16931";
        const report = validateInvoiceXml(xml, profile);
        return {
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify(report, null, 2) }] },
        };
      }

      if (name === "parse_eu_invoice") {
        const xml = String(args["xml"] ?? "");
        const parsed = parseInvoiceXml(xml);
        return {
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify(parsed, null, 2) }] },
        };
      }

      if (name === "generate_ubl_invoice") {
        const result = generateUblXml(args["invoice"] as GenerateInvoiceInput);
        return {
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] },
        };
      }

      if (name === "validate_iban_and_vat") {
        const out: Record<string, unknown> = {};
        if (args["iban"]) out["iban"] = validateIban(String(args["iban"]));
        if (args["vat_id"]) out["vat_id"] = validateEuVatId(String(args["vat_id"]));
        return {
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] },
        };
      }

      return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }],
        },
      };
    }
  }

  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unsupported method: ${method}` } };
}
