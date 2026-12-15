export type InvoiceFormat = "ubl-2.1" | "cii-d16b" | "unknown";
export type ComplianceProfile = "en16931" | "peppol" | "xrechnung";
export type RuleSeverity = "error" | "warning";

export interface PostalAddress {
  street?: string;
  city?: string;
  postal_code?: string;
  country_code?: string;
}

export interface PartyContact {
  name?: string;
  telephone?: string;
  email?: string;
}

export interface InvoiceParty {
  name?: string;
  endpoint_id?: string;
  endpoint_scheme?: string;
  vat_id?: string;
  legal_registration_id?: string;
  address: PostalAddress;
  contact?: PartyContact;
}

export interface InvoiceLine {
  id?: string;
  name?: string;
  description?: string;
  quantity?: number;
  unit_code?: string;
  unit_price?: number;
  line_net_amount?: number;
  tax_category?: string;
  tax_percent?: number;
}

export interface TaxSubtotal {
  taxable_amount?: number;
  tax_amount?: number;
  tax_category?: string;
  tax_percent?: number;
}

export interface PaymentInfo {
  means_code?: string;
  iban?: string;
  bic?: string;
  payment_id?: string;
  terms_note?: string;
}

export interface MonetaryTotals {
  line_extension_amount?: number;
  allowance_total_amount?: number;
  charge_total_amount?: number;
  tax_exclusive_amount?: number;
  tax_amount?: number;
  tax_inclusive_amount?: number;
  prepaid_amount?: number;
  payable_rounding_amount?: number;
  payable_amount?: number;
}

export interface NormalizedInvoice {
  format: InvoiceFormat;
  document_type: "invoice" | "credit_note" | "unknown";
  customization_id?: string;
  profile_id?: string;
  invoice_number?: string;
  issue_date?: string;
  due_date?: string;
  type_code?: string;
  currency_code?: string;
  buyer_reference?: string;
  order_reference?: string;
  seller: InvoiceParty;
  buyer: InvoiceParty;
  payment: PaymentInfo;
  tax_subtotals: TaxSubtotal[];
  totals: MonetaryTotals;
  lines: InvoiceLine[];
}

export interface RuleViolation {
  rule_id: string;
  standard: "EN16931" | "PEPPOL" | "XRECHNUNG" | "XML" | "IDENTIFIERS";
  severity: RuleSeverity;
  field: string;
  message: string;
}

export interface ValidationReport {
  valid: boolean;
  profile: ComplianceProfile;
  format: InvoiceFormat;
  error_count: number;
  warning_count: number;
  checked_rules: number;
  violations: RuleViolation[];
  invoice: NormalizedInvoice | null;
}

export interface GenerateInvoiceInput {
  profile?: ComplianceProfile;
  invoice_number: string;
  issue_date: string;
  due_date?: string;
  currency_code?: string;
  buyer_reference?: string;
  order_reference?: string;
  seller: {
    name: string;
    vat_id?: string;
    endpoint_id?: string;
    endpoint_scheme?: string;
    street?: string;
    city: string;
    postal_code: string;
    country_code: string;
    contact_name?: string;
    contact_phone?: string;
    contact_email?: string;
  };
  buyer: {
    name: string;
    vat_id?: string;
    endpoint_id?: string;
    endpoint_scheme?: string;
    street?: string;
    city: string;
    postal_code: string;
    country_code: string;
  };
  payment?: {
    means_code?: string;
    iban?: string;
    bic?: string;
    payment_id?: string;
    terms_note?: string;
  };
  lines: Array<{
    id?: string;
    name: string;
    description?: string;
    quantity: number;
    unit_code?: string;
    unit_price: number;
    tax_category?: string;
    tax_percent: number;
  }>;
}
