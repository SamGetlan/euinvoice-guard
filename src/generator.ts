import type { ComplianceProfile, GenerateInvoiceInput } from "./types.js";
import { validateInvoiceXml } from "./validator.js";

const CUSTOMIZATION_IDS: Record<ComplianceProfile, string> = {
  en16931: "urn:cen.eu:en16931:2017",
  peppol: "urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0",
  xrechnung: "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0",
};

function escXml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function fmt2(n: number): string {
  return round2(n).toFixed(2);
}

export function generateUblXml(input: GenerateInvoiceInput) {
  const profile: ComplianceProfile = input.profile ?? "peppol";
  const currency = (input.currency_code ?? "EUR").toUpperCase();
  const customizationId = CUSTOMIZATION_IDS[profile];

  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new Error("At least one invoice line is required");
  }

  // Compute line net amounts & group VAT subtotals
  const computedLines = input.lines.map((line, idx) => {
    const lineNet = round2(line.quantity * line.unit_price);
    const taxCategory = line.tax_category ?? (line.tax_percent === 0 ? "Z" : "S");
    return {
      id: line.id ?? String(idx + 1),
      name: line.name,
      description: line.description,
      quantity: line.quantity,
      unit_code: line.unit_code ?? "C62",
      unit_price: line.unit_price,
      line_net: lineNet,
      tax_category: taxCategory,
      tax_percent: line.tax_percent,
    };
  });

  const lineExtensionTotal = round2(computedLines.reduce((s, l) => s + l.line_net, 0));

  const vatBuckets = new Map<string, { category: string; percent: number; taxable: number }>();
  for (const line of computedLines) {
    const key = `${line.tax_category}:${line.tax_percent}`;
    const existing = vatBuckets.get(key);
    if (existing) {
      existing.taxable = round2(existing.taxable + line.line_net);
    } else {
      vatBuckets.set(key, {
        category: line.tax_category,
        percent: line.tax_percent,
        taxable: line.line_net,
      });
    }
  }

  const taxSubtotals = Array.from(vatBuckets.values()).map((b) => ({
    ...b,
    taxAmount: round2(b.taxable * (b.percent / 100)),
  }));

  const totalTax = round2(taxSubtotals.reduce((s, b) => s + b.taxAmount, 0));
  const taxInclusiveTotal = round2(lineExtensionTotal + totalTax);

  const sellerEndpoint =
    input.seller.endpoint_id
      ? `<cbc:EndpointID schemeID="${escXml(input.seller.endpoint_scheme ?? "EM")}">${escXml(input.seller.endpoint_id)}</cbc:EndpointID>`
      : input.seller.contact_email
        ? `<cbc:EndpointID schemeID="EM">${escXml(input.seller.contact_email)}</cbc:EndpointID>`
        : "";

  const buyerEndpoint = input.buyer.endpoint_id
    ? `<cbc:EndpointID schemeID="${escXml(input.buyer.endpoint_scheme ?? "EM")}">${escXml(input.buyer.endpoint_id)}</cbc:EndpointID>`
    : "";

  const sellerTaxBlock = input.seller.vat_id
    ? `<cac:PartyTaxScheme><cbc:CompanyID>${escXml(input.seller.vat_id)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>`
    : "";

  const buyerTaxBlock = input.buyer.vat_id
    ? `<cac:PartyTaxScheme><cbc:CompanyID>${escXml(input.buyer.vat_id)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>`
    : "";

  const sellerContactBlock =
    input.seller.contact_name || input.seller.contact_phone || input.seller.contact_email
      ? `<cac:Contact>${
          input.seller.contact_name ? `<cbc:Name>${escXml(input.seller.contact_name)}</cbc:Name>` : ""
        }${
          input.seller.contact_phone ? `<cbc:Telephone>${escXml(input.seller.contact_phone)}</cbc:Telephone>` : ""
        }${
          input.seller.contact_email ? `<cbc:ElectronicMail>${escXml(input.seller.contact_email)}</cbc:ElectronicMail>` : ""
        }</cac:Contact>`
      : "";

  const paymentMeansBlock = input.payment
    ? `<cac:PaymentMeans>
    <cbc:PaymentMeansCode>${escXml(input.payment.means_code ?? "58")}</cbc:PaymentMeansCode>${
        input.payment.payment_id ? `\n    <cbc:PaymentID>${escXml(input.payment.payment_id)}</cbc:PaymentID>` : ""
      }${
        input.payment.iban
          ? `\n    <cac:PayeeFinancialAccount>
      <cbc:ID>${escXml(input.payment.iban.replace(/\s+/g, "").toUpperCase())}</cbc:ID>${
              input.payment.bic
                ? `\n      <cac:FinancialInstitutionBranch><cbc:ID>${escXml(input.payment.bic)}</cbc:ID></cac:FinancialInstitutionBranch>`
                : ""
            }
    </cac:PayeeFinancialAccount>`
          : ""
      }
  </cac:PaymentMeans>`
    : "";

  const paymentTermsBlock = input.payment?.terms_note
    ? `<cac:PaymentTerms><cbc:Note>${escXml(input.payment.terms_note)}</cbc:Note></cac:PaymentTerms>`
    : "";

  const subtotalsXml = taxSubtotals
    .map(
      (s) => `    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${escXml(currency)}">${fmt2(s.taxable)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${escXml(currency)}">${fmt2(s.taxAmount)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>${escXml(s.category)}</cbc:ID>
        <cbc:Percent>${s.percent}</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>`
    )
    .join("\n");

  const linesXml = computedLines
    .map(
      (l) => `  <cac:InvoiceLine>
    <cbc:ID>${escXml(l.id)}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="${escXml(l.unit_code)}">${l.quantity}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${escXml(currency)}">${fmt2(l.line_net)}</cbc:LineExtensionAmount>
    <cac:Item>${l.description ? `\n      <cbc:Description>${escXml(l.description)}</cbc:Description>` : ""}
      <cbc:Name>${escXml(l.name)}</cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>${escXml(l.tax_category)}</cbc:ID>
        <cbc:Percent>${l.tax_percent}</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="${escXml(currency)}">${fmt2(l.unit_price)}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>${escXml(customizationId)}</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>${escXml(input.invoice_number)}</cbc:ID>
  <cbc:IssueDate>${escXml(input.issue_date)}</cbc:IssueDate>${
    input.due_date ? `\n  <cbc:DueDate>${escXml(input.due_date)}</cbc:DueDate>` : ""
  }
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${escXml(currency)}</cbc:DocumentCurrencyCode>${
    input.buyer_reference ? `\n  <cbc:BuyerReference>${escXml(input.buyer_reference)}</cbc:BuyerReference>` : ""
  }${
    input.order_reference ? `\n  <cac:OrderReference><cbc:ID>${escXml(input.order_reference)}</cbc:ID></cac:OrderReference>` : ""
  }
  <cac:AccountingSupplierParty>
    <cac:Party>
      ${sellerEndpoint}
      <cac:PostalAddress>${
        input.seller.street ? `\n        <cbc:StreetName>${escXml(input.seller.street)}</cbc:StreetName>` : ""
      }
        <cbc:CityName>${escXml(input.seller.city)}</cbc:CityName>
        <cbc:PostalZone>${escXml(input.seller.postal_code)}</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>${escXml(input.seller.country_code.toUpperCase())}</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      ${sellerTaxBlock}
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${escXml(input.seller.name)}</cbc:RegistrationName>
      </cac:PartyLegalEntity>
      ${sellerContactBlock}
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      ${buyerEndpoint}
      <cac:PostalAddress>${
        input.buyer.street ? `\n        <cbc:StreetName>${escXml(input.buyer.street)}</cbc:StreetName>` : ""
      }
        <cbc:CityName>${escXml(input.buyer.city)}</cbc:CityName>
        <cbc:PostalZone>${escXml(input.buyer.postal_code)}</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>${escXml(input.buyer.country_code.toUpperCase())}</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      ${buyerTaxBlock}
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${escXml(input.buyer.name)}</cbc:RegistrationName>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  ${paymentMeansBlock}
  ${paymentTermsBlock}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${escXml(currency)}">${fmt2(totalTax)}</cbc:TaxAmount>
${subtotalsXml}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${escXml(currency)}">${fmt2(lineExtensionTotal)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${escXml(currency)}">${fmt2(lineExtensionTotal)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${escXml(currency)}">${fmt2(taxInclusiveTotal)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${escXml(currency)}">${fmt2(taxInclusiveTotal)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${linesXml}
</Invoice>`;

  const validation = validateInvoiceXml(xml, profile);
  return {
    xml,
    profile,
    totals: {
      currency,
      net_total: lineExtensionTotal,
      tax_total: totalTax,
      gross_total: taxInclusiveTotal,
    },
    validation,
  };
}
