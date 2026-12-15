# EU E-Invoice Guard — EN 16931, Peppol BIS 3.0, XRechnung 3.0 & Factur-X Validator API

[![Live Web Validator](https://img.shields.io/badge/Web%20Validator-Live-10b981)](https://euinvoice-api.getlancreations.workers.dev)
[![RapidAPI](https://img.shields.io/badge/API-RapidAPI%20Hub-3b82f6)](https://rapidapi.com/SamGetlan/api/eu-e-invoice-guard-en-16931-peppol-xrechnung)
[![Apify Store](https://img.shields.io/badge/Apify%20Actor-Pay%20Per%20Event-ff9012)](https://apify.com/getlan_creations/euinvoice-guard)

Stateless, zero-storage European e-invoicing validator, parser, and UBL 2.1 XML generator running on Cloudflare Workers—no Java/KoSIT container required.

- **Free Interactive Web Validator:** https://euinvoice-api.getlancreations.workers.dev
- **Hosted REST API (RapidAPI Hub):** https://rapidapi.com/SamGetlan/api/eu-e-invoice-guard-en-16931-peppol-xrechnung
- **No-Code / Bulk / AI Agent (MCP) on Apify Store:** https://apify.com/getlan_creations/euinvoice-guard
- **OpenAPI 3.0 Spec:** https://euinvoice-api.getlancreations.workers.dev/openapi.json

## Supported Standards & Rules

- **EN 16931 Core (`BR-01`..`BR-27`):** Mandatory invoice metadata, seller/buyer postal addresses, ISO 4217 currency & ISO 3166-1 country codes, line-level validations.
- **Arithmetic & VAT Reconciliation (`BR-CO-10`..`BR-CO-16`, `BR-S-09`):** Verifies line net sums, allowances/charges, multi-rate VAT category subtotals, tax-inclusive totals, and payable amount.
- **Peppol BIS Billing 3.0:** CustomizationID, `BuyerReference`/`OrderReference`, Seller & Buyer `EndpointID` + `@schemeID`.
- **XRechnung 3.0 (Germany B2B/B2G):** `BR-DE-1`, `BR-DE-5`/`6`/`7` seller contact point, `BR-DE-15` Leitweg-ID / buyer reference, `BR-DE-21`.
- **Dual XML Format Parsing:** Auto-detects **UBL 2.1** (`Invoice`/`CreditNote`) and **UN/CEFACT CII** (`CrossIndustryInvoice` — Factur-X / ZUGFeRD) and extracts clean normalized JSON.
- **JSON → Validated UBL 2.1 XML Generator:** Automatically calculates line totals, VAT category buckets, and self-validates the generated XML.
- **Identifier Checks:** ISO 13616 **IBAN Mod-97** checksum validation + EU 27 / UK / CH / NO VAT ID syntax validation.

## API Quick Start

### Validate UBL 2.1 or Factur-X CII XML

```bash
curl -X POST "https://eu-e-invoice-guard-en-16931-peppol-xrechnung.p.rapidapi.com/v1/validate?profile=xrechnung" \
  -H "Content-Type: application/xml" \
  -H "X-RapidAPI-Key: YOUR_RAPIDAPI_KEY" \
  --data-binary @invoice.xml
```

### Validate IBAN + EU VAT ID

```bash
curl "https://eu-e-invoice-guard-en-16931-peppol-xrechnung.p.rapidapi.com/v1/validate/tax-id?iban=DE89370400440532013000&vat_id=DE123456789" \
  -H "X-RapidAPI-Key: YOUR_RAPIDAPI_KEY"
```

## License

MIT
