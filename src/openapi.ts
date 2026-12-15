export function buildOpenApiSpec(serverUrl: string) {
  return {
    openapi: "3.0.3",
    info: {
      title: "EU E-Invoice Guard API (EN 16931 / Peppol / XRechnung / Factur-X)",
      version: "1.0.0",
      description:
        "Deterministic European E-Invoicing Validator & Converter API. Validates UBL 2.1 and UN/CEFACT CII (Factur-X / ZUGFeRD) XML against EN 16931 business rules, Peppol BIS Billing 3.0, and German XRechnung 3.0; converts JSON ↔ UBL 2.1 XML; validates IBAN Mod-97 checksums and EU VAT ID formats.",
    },
    servers: [{ url: serverUrl }],
    paths: {
      "/v1/validate": {
        post: {
          operationId: "validateInvoice",
          summary: "Validate UBL 2.1 or CII XML against EN 16931 / Peppol / XRechnung",
          parameters: [
            {
              name: "profile",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["en16931", "peppol", "xrechnung"], default: "en16931" },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["xml"],
                  properties: {
                    xml: { type: "string" },
                    profile: { type: "string", enum: ["en16931", "peppol", "xrechnung"] },
                  },
                },
              },
              "application/xml": {
                schema: { type: "string" },
              },
            },
          },
          responses: {
            "200": { description: "Detailed rule-by-rule validation report and parsed invoice." },
            "400": { description: "Missing or invalid input." },
          },
        },
      },
      "/v1/parse": {
        post: {
          operationId: "parseInvoice",
          summary: "Parse UBL 2.1 or Factur-X/CII XML into clean normalized JSON",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["xml"],
                  properties: { xml: { type: "string" } },
                },
              },
              "application/xml": { schema: { type: "string" } },
            },
          },
          responses: {
            "200": { description: "Normalized JSON invoice representation." },
            "400": { description: "Malformed XML or unsupported document root." },
          },
        },
      },
      "/v1/generate/ubl": {
        post: {
          operationId: "generateUblInvoice",
          summary: "Generate validated UBL 2.1 / Peppol BIS 3.0 / XRechnung 3.0 XML from JSON",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { type: "object" },
              },
            },
          },
          responses: {
            "200": { description: "Generated UBL 2.1 XML, computed totals, and self-validation report." },
            "400": { description: "Invalid JSON payload." },
          },
        },
      },
      "/v1/validate/tax-id": {
        get: {
          operationId: "validateTaxAndIban",
          summary: "Validate IBAN (ISO 13616 Mod-97) and/or EU VAT ID format",
          parameters: [
            { name: "iban", in: "query", required: false, schema: { type: "string", example: "DE89370400440532013000" } },
            { name: "vat_id", in: "query", required: false, schema: { type: "string", example: "DE123456789" } },
          ],
          responses: {
            "200": { description: "Validation results for supplied identifiers." },
          },
        },
      },
      "/health": {
        get: {
          operationId: "healthCheck",
          summary: "Service health status",
          responses: { "200": { description: "OK" } },
        },
      },
    },
  };
}
