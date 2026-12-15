import {
  isValidCountryCode,
  isValidCurrencyCode,
  isValidIsoDate,
  validateEuVatId,
  validateIban,
} from "./identifiers.js";
import { parseInvoiceXml } from "./parser.js";
import type {
  ComplianceProfile,
  RuleViolation,
  ValidationReport,
} from "./types.js";

const VALID_TYPE_CODES = new Set([
  "71", "80", "82", "84", "102", "218", "219", "326", "331", "380",
  "381", "383", "384", "386", "388", "389", "393", "395", "553", "575",
  "623", "751", "780", "817", "870", "875", "876", "877",
]);

const VALID_TAX_CATEGORIES = new Set(["S", "Z", "E", "AE", "K", "G", "O", "L", "M"]);

function approxEqual(a: number, b: number, eps = 0.015): boolean {
  return Math.abs(a - b) <= eps;
}

export function validateInvoiceXml(
  xml: string,
  profile: ComplianceProfile = "en16931"
): ValidationReport {
  const violations: RuleViolation[] = [];
  let checkedRules = 0;

  const { invoice, xmlError } = parseInvoiceXml(xml);
  checkedRules += 1;

  if (!invoice) {
    violations.push({
      rule_id: "XML-001",
      standard: "XML",
      severity: "error",
      field: "/",
      message: xmlError ?? "Unable to parse XML invoice",
    });
    return {
      valid: false,
      profile,
      format: "unknown",
      error_count: 1,
      warning_count: 0,
      checked_rules: checkedRules,
      violations,
      invoice: null,
    };
  }

  const check = (
    condition: boolean,
    rule_id: string,
    standard: RuleViolation["standard"],
    severity: RuleViolation["severity"],
    field: string,
    message: string
  ) => {
    checkedRules += 1;
    if (!condition) {
      violations.push({ rule_id, standard, severity, field, message });
    }
  };

  // === Core EN 16931 Business Rules ===
  check(
    Boolean(invoice.customization_id),
    "BR-01",
    "EN16931",
    "error",
    "customization_id",
    "An Invoice shall have a Specification identifier (BT-24 / CustomizationID)."
  );
  check(
    Boolean(invoice.invoice_number),
    "BR-02",
    "EN16931",
    "error",
    "invoice_number",
    "An Invoice shall have an Invoice number (BT-1)."
  );
  check(
    isValidIsoDate(invoice.issue_date),
    "BR-03",
    "EN16931",
    "error",
    "issue_date",
    `Invoice issue date (BT-2) must be a valid YYYY-MM-DD date (got "${invoice.issue_date ?? ""}").`
  );
  check(
    Boolean(invoice.type_code && VALID_TYPE_CODES.has(invoice.type_code)),
    "BR-04",
    "EN16931",
    "error",
    "type_code",
    `Invoice type code (BT-3) must be a valid UNTDID 1001 code such as 380 or 381 (got "${invoice.type_code ?? ""}").`
  );
  check(
    isValidCurrencyCode(invoice.currency_code),
    "BR-05",
    "EN16931",
    "error",
    "currency_code",
    `Invoice currency code (BT-5) must be a valid ISO 4217 3-letter code (got "${invoice.currency_code ?? ""}").`
  );

  // Seller & Buyer mandatory fields
  check(
    Boolean(invoice.seller.name),
    "BR-06",
    "EN16931",
    "error",
    "seller.name",
    "An Invoice shall contain the Seller name (BT-27)."
  );
  check(
    Boolean(invoice.buyer.name),
    "BR-07",
    "EN16931",
    "error",
    "buyer.name",
    "An Invoice shall contain the Buyer name (BT-44)."
  );
  check(
    isValidCountryCode(invoice.seller.address.country_code),
    "BR-09",
    "EN16931",
    "error",
    "seller.address.country_code",
    "Seller postal address shall contain a valid ISO 3166-1 alpha-2 country code (BT-40)."
  );
  check(
    isValidCountryCode(invoice.buyer.address.country_code),
    "BR-11",
    "EN16931",
    "error",
    "buyer.address.country_code",
    "Buyer postal address shall contain a valid ISO 3166-1 alpha-2 country code (BT-55)."
  );

  // Monetary Totals presence
  const t = invoice.totals;
  check(
    t.line_extension_amount !== undefined,
    "BR-12",
    "EN16931",
    "error",
    "totals.line_extension_amount",
    "Sum of Invoice line net amount (BT-106) is required."
  );
  check(
    t.tax_exclusive_amount !== undefined,
    "BR-13",
    "EN16931",
    "error",
    "totals.tax_exclusive_amount",
    "Invoice total amount without VAT (BT-109) is required."
  );
  check(
    t.tax_inclusive_amount !== undefined,
    "BR-14",
    "EN16931",
    "error",
    "totals.tax_inclusive_amount",
    "Invoice total amount with VAT (BT-112) is required."
  );
  check(
    t.payable_amount !== undefined,
    "BR-15",
    "EN16931",
    "error",
    "totals.payable_amount",
    "Amount due for payment (BT-115) is required."
  );

  // Lines presence & line-level checks
  check(
    invoice.lines.length > 0,
    "BR-16",
    "EN16931",
    "error",
    "lines",
    "An Invoice shall have at least one Invoice line (BG-25)."
  );

  let sumLineNet = 0;
  invoice.lines.forEach((line, idx) => {
    const pfx = `lines[${idx}]`;
    check(Boolean(line.id), "BR-21", "EN16931", "error", `${pfx}.id`, "Each Invoice line shall have an identifier (BT-126).");
    check(line.quantity !== undefined, "BR-22", "EN16931", "error", `${pfx}.quantity`, "Each Invoice line shall have an invoiced quantity (BT-129).");
    check(Boolean(line.unit_code), "BR-23", "EN16931", "error", `${pfx}.unit_code`, "Each Invoice line quantity shall have a unit of measure code (BT-130).");
    check(line.line_net_amount !== undefined, "BR-24", "EN16931", "error", `${pfx}.line_net_amount`, "Each Invoice line shall have a net amount (BT-131).");
    check(Boolean(line.name), "BR-25", "EN16931", "error", `${pfx}.name`, "Each Invoice line shall contain the Item name (BT-153).");
    check(
      line.unit_price !== undefined && line.unit_price >= 0,
      "BR-27",
      "EN16931",
      "error",
      `${pfx}.unit_price`,
      "Item net price (BT-146) shall not be negative."
    );
    if (line.tax_category) {
      check(
        VALID_TAX_CATEGORIES.has(line.tax_category),
        "BR-S-01",
        "EN16931",
        "error",
        `${pfx}.tax_category`,
        `Invalid UNCL5305 VAT category code "${line.tax_category}".`
      );
    }
    if (line.line_net_amount !== undefined) {
      sumLineNet += line.line_net_amount;
    }
  });

  // === Arithmetic Cross-Checks (BR-CO-10 .. BR-CO-16) ===
  if (t.line_extension_amount !== undefined && invoice.lines.length > 0) {
    check(
      approxEqual(t.line_extension_amount, sumLineNet),
      "BR-CO-10",
      "EN16931",
      "error",
      "totals.line_extension_amount",
      `LineExtensionAmount (${t.line_extension_amount.toFixed(2)}) does not match sum of invoice line net amounts (${sumLineNet.toFixed(2)}).`
    );
  }

  if (t.line_extension_amount !== undefined && t.tax_exclusive_amount !== undefined) {
    const expectedTaxExcl =
      t.line_extension_amount - (t.allowance_total_amount ?? 0) + (t.charge_total_amount ?? 0);
    check(
      approxEqual(t.tax_exclusive_amount, expectedTaxExcl),
      "BR-CO-13",
      "EN16931",
      "error",
      "totals.tax_exclusive_amount",
      `TaxExclusiveAmount (${t.tax_exclusive_amount.toFixed(2)}) must equal LineExtensionAmount - Allowances + Charges (${expectedTaxExcl.toFixed(2)}).`
    );
  }

  if (t.tax_exclusive_amount !== undefined && t.tax_inclusive_amount !== undefined) {
    const expectedTaxIncl = t.tax_exclusive_amount + (t.tax_amount ?? 0);
    check(
      approxEqual(t.tax_inclusive_amount, expectedTaxIncl),
      "BR-CO-15",
      "EN16931",
      "error",
      "totals.tax_inclusive_amount",
      `TaxInclusiveAmount (${t.tax_inclusive_amount.toFixed(2)}) must equal TaxExclusiveAmount + TaxAmount (${expectedTaxIncl.toFixed(2)}).`
    );
  }

  if (t.tax_inclusive_amount !== undefined && t.payable_amount !== undefined) {
    const expectedPayable =
      t.tax_inclusive_amount - (t.prepaid_amount ?? 0) + (t.payable_rounding_amount ?? 0);
    check(
      approxEqual(t.payable_amount, expectedPayable),
      "BR-CO-16",
      "EN16931",
      "error",
      "totals.payable_amount",
      `PayableAmount (${t.payable_amount.toFixed(2)}) must equal TaxInclusiveAmount - Prepaid + Rounding (${expectedPayable.toFixed(2)}).`
    );
  }

  // VAT subtotal math checks
  if (invoice.tax_subtotals.length > 0) {
    let sumTax = 0;
    invoice.tax_subtotals.forEach((sub, idx) => {
      if (sub.tax_amount !== undefined) sumTax += sub.tax_amount;
      if (
        sub.taxable_amount !== undefined &&
        sub.tax_percent !== undefined &&
        sub.tax_amount !== undefined
      ) {
        const expected = Math.round(sub.taxable_amount * (sub.tax_percent / 100) * 100) / 100;
        check(
          approxEqual(sub.tax_amount, expected),
          "BR-S-09",
          "EN16931",
          "error",
          `tax_subtotals[${idx}].tax_amount`,
          `VAT subtotal tax amount (${sub.tax_amount.toFixed(2)}) does not equal TaxableAmount (${sub.taxable_amount.toFixed(2)}) * ${sub.tax_percent}% (${expected.toFixed(2)}).`
        );
      }
    });
    if (t.tax_amount !== undefined) {
      check(
        approxEqual(t.tax_amount, sumTax),
        "BR-CO-14",
        "EN16931",
        "error",
        "totals.tax_amount",
        `Total TaxAmount (${t.tax_amount.toFixed(2)}) does not match sum of VAT category TaxSubtotals (${sumTax.toFixed(2)}).`
      );
    }
  }

  // === Identifier Format Checks (IBAN + EU VAT) ===
  if (invoice.payment.iban) {
    const ibanRes = validateIban(invoice.payment.iban);
    check(
      ibanRes.valid,
      "ID-IBAN-01",
      "IDENTIFIERS",
      "error",
      "payment.iban",
      `Invalid payment IBAN "${invoice.payment.iban}": ${ibanRes.reason ?? "failed Mod-97 checksum"}.`
    );
  }
  if (invoice.seller.vat_id) {
    const vatRes = validateEuVatId(invoice.seller.vat_id);
    check(
      vatRes.valid,
      "ID-VAT-01",
      "IDENTIFIERS",
      "warning",
      "seller.vat_id",
      `Seller VAT ID "${invoice.seller.vat_id}" failed EU format check: ${vatRes.reason ?? "invalid format"}.`
    );
  }
  if (invoice.buyer.vat_id) {
    const vatRes = validateEuVatId(invoice.buyer.vat_id);
    check(
      vatRes.valid,
      "ID-VAT-02",
      "IDENTIFIERS",
      "warning",
      "buyer.vat_id",
      `Buyer VAT ID "${invoice.buyer.vat_id}" failed EU format check: ${vatRes.reason ?? "invalid format"}.`
    );
  }

  // === Peppol BIS Billing 3.0 Rules ===
  if (profile === "peppol") {
    check(
      Boolean(invoice.customization_id?.includes("peppol.eu:2017:poacc:billing:3.0")),
      "PEPPOL-EN16931-R004",
      "PEPPOL",
      "error",
      "customization_id",
      "Peppol BIS Billing 3.0 requires CustomizationID urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0."
    );
    check(
      Boolean(invoice.buyer_reference || invoice.order_reference),
      "PEPPOL-EN16931-R003",
      "PEPPOL",
      "error",
      "buyer_reference",
      "A Buyer reference (BT-10) or Purchase order reference (BT-13) MUST be provided for Peppol."
    );
    check(
      Boolean(invoice.seller.endpoint_id && invoice.seller.endpoint_scheme),
      "PEPPOL-EN16931-R020",
      "PEPPOL",
      "error",
      "seller.endpoint_id",
      "Seller electronic address (EndpointID with schemeID) MUST be provided for Peppol."
    );
    check(
      Boolean(invoice.buyer.endpoint_id && invoice.buyer.endpoint_scheme),
      "PEPPOL-EN16931-R010",
      "PEPPOL",
      "error",
      "buyer.endpoint_id",
      "Buyer electronic address (EndpointID with schemeID) MUST be provided for Peppol."
    );
  }

  // === XRechnung 3.0 (Germany) Rules ===
  if (profile === "xrechnung") {
    check(
      Boolean(invoice.customization_id?.includes("xrechnung")),
      "BR-DE-21",
      "XRECHNUNG",
      "error",
      "customization_id",
      "XRechnung requires a valid XRechnung CustomizationID (e.g., urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0)."
    );
    check(
      Boolean(invoice.payment.means_code),
      "BR-DE-1",
      "XRECHNUNG",
      "error",
      "payment.means_code",
      "XRechnung requires Payment Instructions / PaymentMeansCode (BG-16 / BT-81)."
    );
    check(
      Boolean(invoice.buyer_reference),
      "BR-DE-15",
      "XRECHNUNG",
      "error",
      "buyer_reference",
      "XRechnung requires BuyerReference / Leitweg-ID (BT-10)."
    );
    check(
      Boolean(invoice.seller.contact?.name),
      "BR-DE-5",
      "XRECHNUNG",
      "error",
      "seller.contact.name",
      "XRechnung requires Seller contact point name (BT-41)."
    );
    check(
      Boolean(invoice.seller.contact?.telephone),
      "BR-DE-6",
      "XRECHNUNG",
      "error",
      "seller.contact.telephone",
      "XRechnung requires Seller contact telephone number (BT-42)."
    );
    check(
      Boolean(invoice.seller.contact?.email),
      "BR-DE-7",
      "XRECHNUNG",
      "error",
      "seller.contact.email",
      "XRechnung requires Seller contact email address (BT-43)."
    );
    check(
      Boolean(invoice.due_date || invoice.payment.terms_note),
      "BR-DE-23",
      "XRECHNUNG",
      "warning",
      "due_date",
      "XRechnung recommends providing either Payment Due Date (BT-9) or Payment Terms (BT-20)."
    );
  }

  const errorCount = violations.filter((v) => v.severity === "error").length;
  const warningCount = violations.filter((v) => v.severity === "warning").length;

  return {
    valid: errorCount === 0,
    profile,
    format: invoice.format,
    error_count: errorCount,
    warning_count: warningCount,
    checked_rules: checkedRules,
    violations,
    invoice,
  };
}
