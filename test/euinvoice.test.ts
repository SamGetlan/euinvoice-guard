import { describe, expect, it } from "vitest";
import { generateUblXml } from "../src/generator.js";
import { validateEuVatId, validateIban } from "../src/identifiers.js";
import app from "../src/index.js";
import { parseInvoiceXml } from "../src/parser.js";
import { validateInvoiceXml } from "../src/validator.js";

describe("IBAN & EU VAT Identifier Validators", () => {
  it("validates ISO 13616 Mod-97 IBAN checksums accurately", () => {
    expect(validateIban("DE89 3704 0044 0532 0130 00").valid).toBe(true);
    expect(validateIban("FR76 3000 6000 0112 3456 7890 189").valid).toBe(true);
    expect(validateIban("DE00 3704 0044 0532 0130 00").valid).toBe(false);
    expect(validateIban("DE8937040044").valid).toBe(false);
  });

  it("validates EU VAT ID formats across member states", () => {
    expect(validateEuVatId("DE123456789").valid).toBe(true);
    expect(validateEuVatId("FRXX123456789").valid).toBe(true);
    expect(validateEuVatId("NL123456789B01").valid).toBe(true);
    expect(validateEuVatId("DE12345").valid).toBe(false);
  });
});

describe("UBL 2.1 Generator & Round-Trip Compliance Validation", () => {
  it("generates a 100% valid XRechnung 3.0 UBL invoice with multi-rate VAT", () => {
    const out = generateUblXml({
      profile: "xrechnung",
      invoice_number: "XR-2026-1001",
      issue_date: "2026-12-14",
      due_date: "2027-01-13",
      currency_code: "EUR",
      buyer_reference: "991-12345-67",
      seller: {
        name: "Acme Cloud GmbH",
        vat_id: "DE123456789",
        endpoint_id: "billing@acme.de",
        endpoint_scheme: "EM",
        street: "Friedrichstrasse 100",
        city: "Berlin",
        postal_code: "10117",
        country_code: "DE",
        contact_name: "Anna Schmidt",
        contact_phone: "+49 30 901820",
        contact_email: "billing@acme.de",
      },
      buyer: {
        name: "Muster AG",
        vat_id: "DE987654321",
        endpoint_id: "ap@muster.de",
        endpoint_scheme: "EM",
        city: "Munich",
        postal_code: "80331",
        country_code: "DE",
      },
      payment: {
        means_code: "58",
        iban: "DE89370400440532013000",
        bic: "COBADEFFXXX",
      },
      lines: [
        { name: "SaaS Platform Subscription", quantity: 2, unit_code: "MON", unit_price: 500, tax_percent: 19 },
        { name: "Technical Handbook", quantity: 1, unit_code: "C62", unit_price: 100, tax_percent: 7 },
      ],
    });

    expect(out.totals.net_total).toBe(1100);
    expect(out.totals.tax_total).toBe(197);
    expect(out.totals.gross_total).toBe(1297);
    expect(out.validation.valid).toBe(true);
    expect(out.validation.error_count).toBe(0);
    expect(out.validation.format).toBe("ubl-2.1");
  });

  it("generates a 100% valid Peppol BIS Billing 3.0 UBL invoice", () => {
    const out = generateUblXml({
      profile: "peppol",
      invoice_number: "PEP-2026-09",
      issue_date: "2026-12-14",
      order_reference: "PO-5541",
      seller: {
        name: "Nordic Dev AB",
        vat_id: "SE556677889901",
        endpoint_id: "5566778899",
        endpoint_scheme: "0007",
        city: "Stockholm",
        postal_code: "11122",
        country_code: "SE",
      },
      buyer: {
        name: "Benelux Retail BV",
        vat_id: "NL123456789B01",
        endpoint_id: "0106:12345678",
        endpoint_scheme: "0106",
        city: "Amsterdam",
        postal_code: "1011AB",
        country_code: "NL",
      },
      lines: [{ name: "API Integration", quantity: 5, unit_price: 200, tax_percent: 21 }],
    });

    expect(out.validation.valid).toBe(true);
    expect(out.validation.error_count).toBe(0);
  });
});

describe("EN 16931 / XRechnung / CII Validation Engine", () => {
  it("detects arithmetic mismatches, invalid IBAN, and missing XRechnung contact fields", () => {
    const brokenXml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ID>BAD-1</cbc:ID>
  <cbc:IssueDate>2026-12-14</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty><cac:Party><cac:PostalAddress><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress><cac:PartyLegalEntity><cbc:RegistrationName>Seller</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party><cac:PostalAddress><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress><cac:PartyLegalEntity><cbc:RegistrationName>Buyer</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty>
  <cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode><cac:PayeeFinancialAccount><cbc:ID>DE00370400440532013000</cbc:ID></cac:PayeeFinancialAccount></cac:PaymentMeans>
  <cac:TaxTotal><cbc:TaxAmount currencyID="EUR">100.00</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxableAmount currencyID="EUR">1000.00</cbc:TaxableAmount><cbc:TaxAmount currencyID="EUR">100.00</cbc:TaxAmount><cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>
  <cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount><cbc:TaxExclusiveAmount currencyID="EUR">1000.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="EUR">1190.00</cbc:TaxInclusiveAmount><cbc:PayableAmount currencyID="EUR">1190.00</cbc:PayableAmount></cac:LegalMonetaryTotal>
  <cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:InvoicedQuantity unitCode="C62">1</cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="EUR">950.00</cbc:LineExtensionAmount><cac:Item><cbc:Name>Widget</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent></cac:ClassifiedTaxCategory></cac:Item><cac:Price><cbc:PriceAmount currencyID="EUR">950.00</cbc:PriceAmount></cac:Price></cac:InvoiceLine>
</Invoice>`;

    const report = validateInvoiceXml(brokenXml, "xrechnung");
    const ids = report.violations.map((v) => v.rule_id);
    expect(report.valid).toBe(false);
    expect(ids).toContain("BR-CO-10");
    expect(ids).toContain("BR-CO-15");
    expect(ids).toContain("BR-S-09");
    expect(ids).toContain("ID-IBAN-01");
    expect(ids).toContain("BR-DE-15");
    expect(ids).toContain("BR-DE-5");
  });

  it("parses and validates UN/CEFACT CII (Factur-X / ZUGFeRD) XML", () => {
    const ciiXml = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>FX-2026-77</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261214</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>Consulting</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>250.00</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="HUR">2</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>20</ram:RateApplicablePercent></ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>500.00</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty>
        <ram:Name>Paris Tech SAS</ram:Name>
        <ram:PostalTradeAddress><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Lyon Corp SARL</ram:Name>
        <ram:PostalTradeAddress><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:ApplicableTradeTax><ram:CalculatedAmount>100.00</ram:CalculatedAmount><ram:BasisAmount>500.00</ram:BasisAmount><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>20</ram:RateApplicablePercent></ram:ApplicableTradeTax>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>500.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>500.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount>100.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>600.00</ram:GrandTotalAmount>
        <ram:DuePayableAmount>600.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

    const parsed = parseInvoiceXml(ciiXml);
    expect(parsed.invoice?.format).toBe("cii-d16b");
    expect(parsed.invoice?.issue_date).toBe("2026-12-14");

    const report = validateInvoiceXml(ciiXml, "en16931");
    expect(report.valid).toBe(true);
    expect(report.error_count).toBe(0);
  });
});

describe("HTTP Router, RapidAPI Auth Guard & MCP Endpoint", () => {
  it("enforces RAPIDAPI_PROXY_SECRET on /v1/* when configured", async () => {
    const denied = await app.request(
      "/v1/validate/tax-id?iban=DE89370400440532013000",
      {},
      { RAPIDAPI_PROXY_SECRET: "secret-123" }
    );
    expect(denied.status).toBe(401);

    const allowed = await app.request(
      "/v1/validate/tax-id?iban=DE89370400440532013000",
      { headers: { "x-rapidapi-proxy-secret": "secret-123" } },
      { RAPIDAPI_PROXY_SECRET: "secret-123" }
    );
    expect(allowed.status).toBe(200);
  });

  it("exposes OpenAPI, Web UI, and MCP tools/list", async () => {
    const spec = await app.request("/openapi.json");
    expect(spec.status).toBe(200);
    const ui = await app.request("/");
    expect(ui.status).toBe(200);
    const mcp = await app.request("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(mcp.status).toBe(200);
    const body = (await mcp.json()) as { result: { tools: Array<{ name: string }> } };
    expect(body.result.tools.map((t) => t.name)).toContain("validate_eu_invoice");
  });
});
