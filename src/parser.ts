import { XMLParser, XMLValidator } from "fast-xml-parser";
import type {
  InvoiceLine,
  InvoiceParty,
  NormalizedInvoice,
  TaxSubtotal,
} from "./types.js";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
  isArray: (tagName) =>
    [
      "InvoiceLine",
      "CreditNoteLine",
      "TaxSubtotal",
      "TaxTotal",
      "IncludedSupplyChainTradeLineItem",
      "ApplicableTradeTax",
      "PaymentMeans",
    ].includes(tagName),
});

type XmlNode = Record<string, unknown>;

function asObj(val: unknown): XmlNode | undefined {
  return val && typeof val === "object" && !Array.isArray(val) ? (val as XmlNode) : undefined;
}

function asArray(val: unknown): XmlNode[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter((v): v is XmlNode => Boolean(v && typeof v === "object"));
  return typeof val === "object" ? [val as XmlNode] : [];
}

function getText(val: unknown): string | undefined {
  if (val === undefined || val === null) return undefined;
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    const s = String(val).trim();
    return s.length > 0 ? s : undefined;
  }
  const obj = asObj(val);
  if (obj && obj["#text"] !== undefined) {
    const s = String(obj["#text"]).trim();
    return s.length > 0 ? s : undefined;
  }
  return undefined;
}

function getAttr(val: unknown, attrName: string): string | undefined {
  const obj = asObj(val);
  if (!obj) return undefined;
  const raw = obj[`@_${attrName}`];
  return raw !== undefined ? String(raw).trim() : undefined;
}

function getNum(val: unknown): number | undefined {
  const txt = getText(val);
  if (!txt) return undefined;
  const num = Number(txt);
  return Number.isFinite(num) ? num : undefined;
}

function normalizeCiiDate(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim();
  if (/^\d{8}$/.test(cleaned)) {
    return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 6)}-${cleaned.slice(6, 8)}`;
  }
  return cleaned;
}

function parseUblParty(partyWrapper: XmlNode | undefined): InvoiceParty {
  const party = asObj(partyWrapper?.["Party"]) ?? partyWrapper;
  const postal = asObj(party?.["PostalAddress"]);
  const country = asObj(postal?.["Country"]);
  const legal = asObj(party?.["PartyLegalEntity"]);
  const partyName = asObj(party?.["PartyName"]);
  const taxScheme = asArray(party?.["PartyTaxScheme"])[0];
  const contact = asObj(party?.["Contact"]);
  const endpointNode = party?.["EndpointID"];

  return {
    name: getText(legal?.["RegistrationName"]) ?? getText(partyName?.["Name"]),
    endpoint_id: getText(endpointNode),
    endpoint_scheme: getAttr(endpointNode, "schemeID"),
    vat_id: getText(taxScheme?.["CompanyID"]),
    legal_registration_id: getText(legal?.["CompanyID"]),
    address: {
      street: getText(postal?.["StreetName"]),
      city: getText(postal?.["CityName"]),
      postal_code: getText(postal?.["PostalZone"]),
      country_code: getText(country?.["IdentificationCode"]),
    },
    contact: contact
      ? {
          name: getText(contact["Name"]),
          telephone: getText(contact["Telephone"]),
          email: getText(contact["ElectronicMail"]),
        }
      : undefined,
  };
}

function parseUbl(root: XmlNode, isCreditNote: boolean): NormalizedInvoice {
  const totalsNode = asObj(root["LegalMonetaryTotal"]);
  const taxTotals = asArray(root["TaxTotal"]);
  const primaryTaxTotal = taxTotals[0];
  const taxSubtotals: TaxSubtotal[] = asArray(primaryTaxTotal?.["TaxSubtotal"]).map((sub) => {
    const cat = asObj(sub["TaxCategory"]);
    return {
      taxable_amount: getNum(sub["TaxableAmount"]),
      tax_amount: getNum(sub["TaxAmount"]),
      tax_category: getText(cat?.["ID"]),
      tax_percent: getNum(cat?.["Percent"]),
    };
  });

  const paymentMeans = asArray(root["PaymentMeans"])[0];
  const payeeAccount = asObj(paymentMeans?.["PayeeFinancialAccount"]);
  const finBranch = asObj(payeeAccount?.["FinancialInstitutionBranch"]);
  const paymentTerms = asObj(root["PaymentTerms"]);
  const orderRef = asObj(root["OrderReference"]);

  const rawLines = asArray(isCreditNote ? root["CreditNoteLine"] : root["InvoiceLine"]);
  const lines: InvoiceLine[] = rawLines.map((line) => {
    const qtyNode = isCreditNote ? line["CreditedQuantity"] : line["InvoicedQuantity"];
    const item = asObj(line["Item"]);
    const price = asObj(line["Price"]);
    const taxCat = asObj(item?.["ClassifiedTaxCategory"]);
    return {
      id: getText(line["ID"]),
      name: getText(item?.["Name"]),
      description: getText(item?.["Description"]),
      quantity: getNum(qtyNode),
      unit_code: getAttr(qtyNode, "unitCode"),
      unit_price: getNum(price?.["PriceAmount"]),
      line_net_amount: getNum(line["LineExtensionAmount"]),
      tax_category: getText(taxCat?.["ID"]),
      tax_percent: getNum(taxCat?.["Percent"]),
    };
  });

  return {
    format: "ubl-2.1",
    document_type: isCreditNote ? "credit_note" : "invoice",
    customization_id: getText(root["CustomizationID"]),
    profile_id: getText(root["ProfileID"]),
    invoice_number: getText(root["ID"]),
    issue_date: getText(root["IssueDate"]),
    due_date: getText(root["DueDate"]),
    type_code: getText(isCreditNote ? root["CreditNoteTypeCode"] : root["InvoiceTypeCode"]),
    currency_code: getText(root["DocumentCurrencyCode"]),
    buyer_reference: getText(root["BuyerReference"]),
    order_reference: getText(orderRef?.["ID"]),
    seller: parseUblParty(asObj(root["AccountingSupplierParty"])),
    buyer: parseUblParty(asObj(root["AccountingCustomerParty"])),
    payment: {
      means_code: getText(paymentMeans?.["PaymentMeansCode"]),
      iban: getText(payeeAccount?.["ID"]),
      bic: getText(finBranch?.["ID"]),
      payment_id: getText(paymentMeans?.["PaymentID"]),
      terms_note: getText(paymentTerms?.["Note"]),
    },
    tax_subtotals: taxSubtotals,
    totals: {
      line_extension_amount: getNum(totalsNode?.["LineExtensionAmount"]),
      allowance_total_amount: getNum(totalsNode?.["AllowanceTotalAmount"]),
      charge_total_amount: getNum(totalsNode?.["ChargeTotalAmount"]),
      tax_exclusive_amount: getNum(totalsNode?.["TaxExclusiveAmount"]),
      tax_amount: getNum(primaryTaxTotal?.["TaxAmount"]),
      tax_inclusive_amount: getNum(totalsNode?.["TaxInclusiveAmount"]),
      prepaid_amount: getNum(totalsNode?.["PrepaidAmount"]),
      payable_rounding_amount: getNum(totalsNode?.["PayableRoundingAmount"]),
      payable_amount: getNum(totalsNode?.["PayableAmount"]),
    },
    lines,
  };
}

function parseCiiParty(party: XmlNode | undefined): InvoiceParty {
  const postal = asObj(party?.["PostalTradeAddress"]);
  const taxReg = asArray(party?.["SpecifiedTaxRegistration"])[0];
  const legal = asObj(party?.["SpecifiedLegalOrganization"]);
  const contact = asObj(party?.["DefinedTradeContact"]);
  const uriComm = asObj(party?.["URIUniversalCommunication"]);
  const uriId = uriComm?.["URIID"];

  return {
    name: getText(party?.["Name"]),
    endpoint_id: getText(uriId),
    endpoint_scheme: getAttr(uriId, "schemeID"),
    vat_id: getText(taxReg?.["ID"]),
    legal_registration_id: getText(legal?.["ID"]),
    address: {
      street: getText(postal?.["LineOne"]),
      city: getText(postal?.["CityName"]),
      postal_code: getText(postal?.["PostcodeCode"]),
      country_code: getText(postal?.["CountryID"]),
    },
    contact: contact
      ? {
          name: getText(contact["PersonName"]),
          telephone: getText(asObj(contact["TelephoneUniversalCommunication"])?.["CompleteNumber"]),
          email: getText(asObj(contact["EmailURIUniversalCommunication"])?.["URIID"]),
        }
      : undefined,
  };
}

function parseCii(root: XmlNode): NormalizedInvoice {
  const ctx = asObj(root["ExchangedDocumentContext"]);
  const doc = asObj(root["ExchangedDocument"]);
  const tx = asObj(root["SupplyChainTradeTransaction"]);
  const agreement = asObj(tx?.["ApplicableHeaderTradeAgreement"]);
  const settlement = asObj(tx?.["ApplicableHeaderTradeSettlement"]);
  const summary = asObj(settlement?.["SpecifiedTradeSettlementHeaderMonetarySummation"]);
  const paymentMeans = asArray(settlement?.["SpecifiedTradeSettlementPaymentMeans"])[0];
  const payeeAcc = asObj(paymentMeans?.["PayeePartyCreditorFinancialAccount"]);
  const payeeInst = asObj(paymentMeans?.["PayeeSpecifiedCreditorFinancialInstitution"]);
  const paymentTerms = asObj(settlement?.["SpecifiedTradePaymentTerms"]);

  const taxSubtotals: TaxSubtotal[] = asArray(settlement?.["ApplicableTradeTax"]).map((tax) => ({
    taxable_amount: getNum(tax["BasisAmount"]),
    tax_amount: getNum(tax["CalculatedAmount"]),
    tax_category: getText(tax["CategoryCode"]),
    tax_percent: getNum(tax["RateApplicablePercent"]),
  }));

  const rawLines = asArray(tx?.["IncludedSupplyChainTradeLineItem"]);
  const lines: InvoiceLine[] = rawLines.map((item) => {
    const lineDoc = asObj(item["AssociatedDocumentLineDocument"]);
    const prod = asObj(item["SpecifiedTradeProduct"]);
    const lineAgreement = asObj(item["SpecifiedLineTradeAgreement"]);
    const lineDelivery = asObj(item["SpecifiedLineTradeDelivery"]);
    const lineSettlement = asObj(item["SpecifiedLineTradeSettlement"]);
    const lineTax = asArray(lineSettlement?.["ApplicableTradeTax"])[0];
    const lineSummary = asObj(lineSettlement?.["SpecifiedTradeSettlementLineMonetarySummation"]);
    const netPrice = asObj(lineAgreement?.["NetPriceProductTradePrice"]);
    const qtyNode = lineDelivery?.["BilledQuantity"];

    return {
      id: getText(lineDoc?.["LineID"]),
      name: getText(prod?.["Name"]),
      description: getText(prod?.["Description"]),
      quantity: getNum(qtyNode),
      unit_code: getAttr(qtyNode, "unitCode"),
      unit_price: getNum(netPrice?.["ChargeAmount"]),
      line_net_amount: getNum(lineSummary?.["LineTotalAmount"]),
      tax_category: getText(lineTax?.["CategoryCode"]),
      tax_percent: getNum(lineTax?.["RateApplicablePercent"]),
    };
  });

  const typeCode = getText(doc?.["TypeCode"]);
  const issueDateStr = getText(asObj(doc?.["IssueDateTime"])?.["DateTimeString"]);
  const dueDateStr = getText(asObj(paymentTerms?.["DueDateDateTime"])?.["DateTimeString"]);

  return {
    format: "cii-d16b",
    document_type: typeCode === "381" ? "credit_note" : "invoice",
    customization_id: getText(asObj(ctx?.["GuidelineSpecifiedDocumentContextParameter"])?.["ID"]),
    profile_id: getText(asObj(ctx?.["BusinessProcessSpecifiedDocumentContextParameter"])?.["ID"]),
    invoice_number: getText(doc?.["ID"]),
    issue_date: normalizeCiiDate(issueDateStr),
    due_date: normalizeCiiDate(dueDateStr),
    type_code: typeCode,
    currency_code: getText(settlement?.["InvoiceCurrencyCode"]),
    buyer_reference: getText(agreement?.["BuyerReference"]),
    order_reference: getText(asObj(agreement?.["BuyerOrderReferencedDocument"])?.["IssuerAssignedID"]),
    seller: parseCiiParty(asObj(agreement?.["SellerTradeParty"])),
    buyer: parseCiiParty(asObj(agreement?.["BuyerTradeParty"])),
    payment: {
      means_code: getText(paymentMeans?.["TypeCode"]),
      iban: getText(payeeAcc?.["IBANID"]),
      bic: getText(payeeInst?.["BICID"]),
      payment_id: getText(settlement?.["PaymentReference"]),
      terms_note: getText(paymentTerms?.["Description"]),
    },
    tax_subtotals: taxSubtotals,
    totals: {
      line_extension_amount: getNum(summary?.["LineTotalAmount"]),
      allowance_total_amount: getNum(summary?.["AllowanceTotalAmount"]),
      charge_total_amount: getNum(summary?.["ChargeTotalAmount"]),
      tax_exclusive_amount: getNum(summary?.["TaxBasisTotalAmount"]),
      tax_amount: getNum(summary?.["TaxTotalAmount"]),
      tax_inclusive_amount: getNum(summary?.["GrandTotalAmount"]),
      prepaid_amount: getNum(summary?.["TotalPrepaidAmount"]),
      payable_rounding_amount: getNum(summary?.["RoundingAmount"]),
      payable_amount: getNum(summary?.["DuePayableAmount"]),
    },
    lines,
  };
}

export function parseInvoiceXml(xml: string): { invoice: NormalizedInvoice | null; xmlError?: string } {
  if (!xml || !xml.trim()) {
    return { invoice: null, xmlError: "XML payload is empty" };
  }

  const validXml = XMLValidator.validate(xml);
  if (validXml !== true) {
    return {
      invoice: null,
      xmlError: `Malformed XML at line ${validXml.err.line}: ${validXml.err.msg}`,
    };
  }

  const parsed = xmlParser.parse(xml) as XmlNode;
  if (parsed["Invoice"]) {
    return { invoice: parseUbl(asObj(parsed["Invoice"])!, false) };
  }
  if (parsed["CreditNote"]) {
    return { invoice: parseUbl(asObj(parsed["CreditNote"])!, true) };
  }
  if (parsed["CrossIndustryInvoice"]) {
    return { invoice: parseCii(asObj(parsed["CrossIndustryInvoice"])!) };
  }

  return {
    invoice: null,
    xmlError:
      "Unrecognized root XML element. Expected UBL 2.1 <Invoice>/<CreditNote> or UN/CEFACT CII <CrossIndustryInvoice>.",
  };
}
