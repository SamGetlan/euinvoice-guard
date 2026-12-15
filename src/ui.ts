export interface EuSeoPage {
  path: string;
  title: string;
  metaDescription: string;
  h1: string;
  subtitle: string;
  defaultProfile: "en16931" | "peppol" | "xrechnung";
}

export const EUINVOICE_SEO_PAGES: Record<string, EuSeoPage> = {
  "/": {
    path: "/",
    title: "EU E-Invoice Guard — Free EN 16931, Peppol BIS 3.0, XRechnung & Factur-X Validator + API",
    metaDescription:
      "Validate UBL 2.1 & UN/CEFACT CII (Factur-X / ZUGFeRD) XML e-invoices against EN 16931, Peppol BIS Billing 3.0, and XRechnung 3.0 rules. Convert JSON to UBL XML via fast REST & MCP API.",
    h1: "EN 16931, Peppol BIS 3.0 & XRechnung Validator API",
    subtitle:
      "Validate UBL 2.1 and Factur-X / ZUGFeRD (CII) XML e-invoices, catch arithmetic & VAT mismatches, verify IBAN Mod-97 checksums, and convert clean JSON into compliant European e-invoices via one fast edge API.",
    defaultProfile: "xrechnung",
  },
  "/xrechnung-validator": {
    path: "/xrechnung-validator",
    title: "Free XRechnung 3.0 Validator Online + REST API (Germany B2B/B2G E-Invoicing)",
    metaDescription:
      "Validate German XRechnung 3.0 UBL and CII XML invoices online without Java/KoSIT. Checks Leitweg-ID (BR-DE-15), seller contact rules (BR-DE-5/6/7), VAT math, and IBAN Mod-97.",
    h1: "XRechnung 3.0 Validator (Germany B2B & B2G)",
    subtitle:
      "Validate XRechnung 3.0 XML instantly in the browser or via REST API—checks BR-DE-1..23, Leitweg-ID, EN 16931 arithmetic, VAT subtotals, and IBAN checksums with zero data storage.",
    defaultProfile: "xrechnung",
  },
  "/peppol-validator": {
    path: "/peppol-validator",
    title: "Free Peppol BIS Billing 3.0 Validator Online + JSON-to-UBL API",
    metaDescription:
      "Validate UBL 2.1 invoices against Peppol BIS Billing 3.0 rules (PEPPOL-EN16931-R003/R004/R010/R020), EndpointID schemeIDs, and EN 16931 totals before hitting a Peppol Access Point.",
    h1: "Peppol BIS Billing 3.0 UBL Validator & API",
    subtitle:
      "Catch missing Peppol EndpointIDs, invalid schemeIDs, and VAT subtotal rounding mismatches before submitting invoices to your Peppol Access Point.",
    defaultProfile: "peppol",
  },
  "/factur-x-validator": {
    path: "/factur-x-validator",
    title: "Free Factur-X & ZUGFeRD (CII XML) EN 16931 Validator & XML-to-JSON Parser API",
    metaDescription:
      "Validate and parse UN/CEFACT Cross-Industry Invoice (CII) XML used by Factur-X (France) and ZUGFeRD (Germany) against EN 16931 business and arithmetic rules.",
    h1: "Factur-X & ZUGFeRD (CII XML) EN 16931 Validator",
    subtitle:
      "Paste any Factur-X or ZUGFeRD CrossIndustryInvoice XML to verify EN 16931 compliance, VAT totals, and extract clean normalized JSON.",
    defaultProfile: "en16931",
  },
  "/iban-vat-validator": {
    path: "/iban-vat-validator",
    title: "Free IBAN Mod-97 Checksum & EU 27 VAT ID Format Validator API",
    metaDescription:
      "Deterministic ISO 13616 IBAN Mod-97 length & checksum validation plus structural VAT ID verification across all 27 EU countries, UK, Switzerland, and Norway.",
    h1: "IBAN Mod-97 & EU 27 VAT ID Format Validator",
    subtitle:
      "Verify SEPA IBAN checksums and European VAT identifier syntax instantly or embed our stateless REST endpoint in your checkout and ERP onboarding flows.",
    defaultProfile: "en16931",
  },
};

export function renderSitemapXml(baseUrl: string): string {
  const clean = baseUrl.replace(/\/$/, "");
  const today = new Date().toISOString().slice(0, 10);
  const urls = Object.keys(EUINVOICE_SEO_PAGES)
    .map(
      (p) =>
        `  <url><loc>${clean}${p === "/" ? "" : p}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>${p === "/" ? "1.0" : "0.8"}</priority></url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
}

export function renderLandingHtml(
  rapidApiUrl: string,
  baseUrl: string,
  pagePath = "/"
): string {
  const page = EUINVOICE_SEO_PAGES[pagePath] ?? EUINVOICE_SEO_PAGES["/"]!;
  const safeRapid = rapidApiUrl.replace(/"/g, "&quot;");
  const safeBase = baseUrl.replace(/\/$/, "").replace(/"/g, "&quot;");
  const canonical = `${safeBase}${page.path === "/" ? "" : page.path}`;
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "EU E-Invoice Guard",
    url: canonical,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    description: page.metaDescription,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(page.title)}</title>
  <meta name="description" content="${esc(page.metaDescription)}" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:title" content="${esc(page.title)}" />
  <meta property="og:description" content="${esc(page.metaDescription)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <script type="application/ld+json">${jsonLd}</script>
  <style>
    :root { --bg:#090d14; --card:#111827; --border:#1f2a3e; --text:#e5ecf6; --muted:#94a3b8; --accent:#10b981; --accent-hover:#059669; --bad:#ef4444; --warn:#f59e0b; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif; background:radial-gradient(circle at top,#0f2224 0%,var(--bg) 52%); color:var(--text); line-height:1.55; min-height:100vh; }
    .wrap { max-width:980px; margin:0 auto; padding:34px 20px 72px; }
    header { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:38px; flex-wrap:wrap; }
    .brand { font-weight:700; font-size:1.15rem; display:flex; align-items:center; gap:10px; color:var(--text); text-decoration:none; }
    .badge { font-size:0.72rem; background:rgba(16,185,129,0.16); color:#6ee7b7; padding:3px 9px; border-radius:999px; border:1px solid rgba(16,185,129,0.35); }
    nav { display:flex; gap:14px; align-items:center; font-size:0.88rem; flex-wrap:wrap; }
    nav a { color:var(--muted); text-decoration:none; }
    nav a:hover { color:var(--text); }
    .btn { background:var(--accent); color:#052e16 !important; padding:9px 16px; border-radius:8px; font-weight:700; border:none; cursor:pointer; text-decoration:none; font-size:0.92rem; }
    .btn:hover { background:var(--accent-hover); color:#fff !important; }
    .btn-ghost { background:none; border:1px solid var(--border); color:var(--muted); padding:6px 12px; border-radius:8px; cursor:pointer; font-size:0.84rem; }
    .btn-ghost:hover { border-color:var(--accent); color:var(--text); }
    h1 { font-size:clamp(1.85rem,4vw,2.65rem); line-height:1.15; margin:0 0 12px; letter-spacing:-0.03em; }
    .sub { color:var(--muted); font-size:1.02rem; max-width:760px; margin:0 0 24px; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:20px; margin-bottom:18px; }
    textarea { width:100%; min-height:220px; background:#070b11; border:1px solid var(--border); color:#cbd5e1; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:0.82rem; padding:12px; border-radius:10px; resize:vertical; }
    input[type="text"] { background:#070b11; border:1px solid var(--border); color:var(--text); padding:10px 12px; border-radius:8px; font-size:0.92rem; flex:1; min-width:200px; }
    .controls { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-top:12px; }
    select { background:#070b11; color:var(--text); border:1px solid var(--border); padding:9px 12px; border-radius:8px; font-size:0.9rem; }
    .status-pass { background:rgba(16,185,129,0.14); border:1px solid rgba(16,185,129,0.4); color:#6ee7b7; padding:12px 16px; border-radius:10px; font-weight:700; margin-bottom:14px; }
    .status-fail { background:rgba(239,68,68,0.14); border:1px solid rgba(239,68,68,0.4); color:#fca5a5; padding:12px 16px; border-radius:10px; font-weight:700; margin-bottom:14px; }
    .v-item { border-left:3px solid var(--bad); padding:8px 12px; margin-bottom:8px; background:rgba(255,255,255,0.02); border-radius:6px; font-size:0.88rem; }
    .v-item.warning { border-left-color:var(--warn); }
    pre { background:#070b11; border:1px solid var(--border); padding:14px; border-radius:10px; overflow-x:auto; font-size:0.82rem; color:#cbd5e1; }
    .tools-nav { display:flex; gap:10px; flex-wrap:wrap; margin-top:24px; }
    .tools-nav a { color:var(--muted); font-size:0.84rem; text-decoration:none; border:1px solid var(--border); padding:6px 11px; border-radius:8px; }
    .tools-nav a:hover { color:var(--text); border-color:var(--accent); }
    footer { margin-top:44px; border-top:1px solid var(--border); padding-top:16px; font-size:0.84rem; color:var(--muted); display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; }
    footer a { color:var(--muted); }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <a class="brand" href="/">
        <span>EU E-Invoice Guard</span>
        <span class="badge">EN 16931 &middot; Peppol &middot; XRechnung</span>
      </a>
      <nav>
        <a href="/xrechnung-validator">XRechnung</a>
        <a href="/peppol-validator">Peppol</a>
        <a href="/factur-x-validator">Factur-X</a>
        <a href="/iban-vat-validator">IBAN / VAT</a>
        <a href="https://github.com/SamGetlan/euinvoice-guard" target="_blank" rel="noopener">GitHub</a>
        <a class="btn" href="${safeRapid}" target="_blank" rel="noopener">Get API Key</a>
      </nav>
    </header>

    <h1>${esc(page.h1)}</h1>
    <p class="sub">${esc(page.subtitle)}</p>

    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
        <strong>Quick IBAN Mod-97 &amp; EU VAT ID Check</strong>
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        <input id="ibanIn" type="text" value="DE89370400440532013000" placeholder="IBAN (e.g. DE89370400440532013000)" />
        <input id="vatIn" type="text" value="DE123456789" placeholder="EU VAT ID (e.g. DE123456789)" />
        <button type="button" class="btn" onclick="checkTaxId()">Verify IDs</button>
      </div>
      <div id="taxOut" style="margin-top:12px; display:none;"></div>
    </div>

    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
        <strong>Paste UBL 2.1 or CII (Factur-X / ZUGFeRD) XML Invoice</strong>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-ghost" onclick="loadSample('xrechnung')">Load Valid XRechnung 3.0</button>
          <button type="button" class="btn-ghost" onclick="loadSample('broken')">Load Broken VAT Math XML</button>
        </div>
      </div>
      <textarea id="xmlInput" placeholder="<?xml version='1.0'?>\n<Invoice ...>"></textarea>
      <div class="controls">
        <div style="display:flex; gap:10px; align-items:center;">
          <label for="profileSel" style="font-size:0.88rem;color:var(--muted);">Compliance Profile:</label>
          <select id="profileSel">
            <option value="en16931"${page.defaultProfile === "en16931" ? " selected" : ""}>EN 16931 Core</option>
            <option value="peppol"${page.defaultProfile === "peppol" ? " selected" : ""}>Peppol BIS Billing 3.0</option>
            <option value="xrechnung"${page.defaultProfile === "xrechnung" ? " selected" : ""}>XRechnung 3.0 (Germany)</option>
          </select>
        </div>
        <button id="validateBtn" type="button" class="btn" onclick="runValidate()">Validate XML</button>
      </div>
    </div>

    <div id="output" style="display:none;" class="card"></div>

    <section id="api" class="card" style="background:linear-gradient(135deg,rgba(16,185,129,0.12),rgba(59,130,246,0.08)); border-color:rgba(16,185,129,0.35);">
      <h2 style="margin-top:0;">Integrate E-Invoice Validation &amp; JSON&rarr;UBL Generation in Minutes</h2>
      <p style="color:var(--muted);">Stateless, zero-storage compliance checks on Cloudflare Workers. Supports REST (<code>/v1/validate</code>, <code>/v1/generate/ubl</code>, <code>/v1/parse</code>, <code>/v1/validate/tax-id</code>) and AI Agent MCP (<code>POST /mcp</code>). Free tier includes 50 req/mo; Pro starts at \$19/mo.</p>
      <pre><code>curl -X POST "https://eu-e-invoice-guard-en-16931-peppol-xrechnung.p.rapidapi.com/v1/validate?profile=xrechnung" \\
  -H "Content-Type: application/xml" \\
  -H "X-RapidAPI-Key: YOUR_API_KEY" \\
  --data-binary @invoice.xml</code></pre>
      <div style="margin-top:14px; display:flex; gap:12px; flex-wrap:wrap;">
        <a class="btn" href="${safeRapid}" target="_blank" rel="noopener">Start Free on RapidAPI</a>
        <a class="btn-ghost" href="/openapi.json" style="text-decoration:none; display:inline-flex; align-items:center;">OpenAPI 3.0 JSON</a>
      </div>
    </section>

    <div class="tools-nav">
      <a href="/xrechnung-validator">XRechnung 3.0 Validator</a>
      <a href="/peppol-validator">Peppol BIS 3.0 Validator</a>
      <a href="/factur-x-validator">Factur-X / ZUGFeRD Validator</a>
      <a href="/iban-vat-validator">IBAN &amp; EU VAT Validator</a>
      <a href="https://mailauth-api.getlancreations.workers.dev" target="_blank" rel="noopener">MailAuth Audit API &rarr;</a>
    </div>

    <footer>
      <span>EU E-Invoice Guard API &mdash; Stateless EN 16931 / UBL 2.1 / CII Engine</span>
      <span><a href="/health">Status</a> &middot; <a href="/openapi.json">OpenAPI</a> &middot; <a href="/sitemap.xml">Sitemap</a></span>
    </footer>
  </div>

  <script>
    const SAMPLES = {
      xrechnung: \`<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>INV-2026-0042</cbc:ID>
  <cbc:IssueDate>2026-12-14</cbc:IssueDate>
  <cbc:DueDate>2027-01-13</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>991-12345-67</cbc:BuyerReference>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cbc:EndpointID schemeID="EM">billing@acme-gmbh.de</cbc:EndpointID>
      <cac:PostalAddress>
        <cbc:StreetName>Friedrichstrasse 100</cbc:StreetName>
        <cbc:CityName>Berlin</cbc:CityName>
        <cbc:PostalZone>10117</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>DE123456789</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity><cbc:RegistrationName>Acme SaaS GmbH</cbc:RegistrationName></cac:PartyLegalEntity>
      <cac:Contact>
        <cbc:Name>Max Mustermann</cbc:Name>
        <cbc:Telephone>+49 30 123456</cbc:Telephone>
        <cbc:ElectronicMail>billing@acme-gmbh.de</cbc:ElectronicMail>
      </cac:Contact>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cbc:EndpointID schemeID="EM">ap@buyer-ag.de</cbc:EndpointID>
      <cac:PostalAddress>
        <cbc:CityName>Munich</cbc:CityName>
        <cbc:PostalZone>80331</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyLegalEntity><cbc:RegistrationName>Buyer AG</cbc:RegistrationName></cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cac:PayeeFinancialAccount><cbc:ID>DE89370400440532013000</cbc:ID></cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">190.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">1000.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">190.00</cbc:TaxAmount>
      <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">1000.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">1190.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">1190.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="HUR">10</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>Cloud Engineering Services</cbc:Name>
      <cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">100.00</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</Invoice>\`,
      broken: \`<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ID>BAD-2026-01</cbc:ID>
  <cbc:IssueDate>2026-12-14</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty><cac:Party><cac:PostalAddress><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress><cac:PartyLegalEntity><cbc:RegistrationName>Broken Corp</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party><cac:PostalAddress><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress><cac:PartyLegalEntity><cbc:RegistrationName>Client GmbH</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty>
  <cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode><cac:PayeeFinancialAccount><cbc:ID>DE00370400440532013000</cbc:ID></cac:PayeeFinancialAccount></cac:PaymentMeans>
  <cac:TaxTotal><cbc:TaxAmount currencyID="EUR">100.00</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxableAmount currencyID="EUR">1000.00</cbc:TaxableAmount><cbc:TaxAmount currencyID="EUR">100.00</cbc:TaxAmount><cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>
  <cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount><cbc:TaxExclusiveAmount currencyID="EUR">1000.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="EUR">1190.00</cbc:TaxInclusiveAmount><cbc:PayableAmount currencyID="EUR">1190.00</cbc:PayableAmount></cac:LegalMonetaryTotal>
  <cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:InvoicedQuantity unitCode="C62">1</cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="EUR">950.00</cbc:LineExtensionAmount><cac:Item><cbc:Name>License</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item><cac:Price><cbc:PriceAmount currencyID="EUR">950.00</cbc:PriceAmount></cac:Price></cac:InvoiceLine>
</Invoice>\`
    };

    function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
    function loadSample(k) { document.getElementById('xmlInput').value = SAMPLES[k]; }
    loadSample('xrechnung');

    async function checkTaxId() {
      const iban = document.getElementById('ibanIn').value.trim();
      const vat = document.getElementById('vatIn').value.trim();
      const out = document.getElementById('taxOut');
      const params = new URLSearchParams();
      if (iban) params.set('iban', iban);
      if (vat) params.set('vat_id', vat);
      try {
        const res = await fetch('/api/demo/tax-id?' + params.toString());
        const data = await res.json();
        out.innerHTML = '<pre><code>' + esc(JSON.stringify(data, null, 2)) + '</code></pre>';
        out.style.display = 'block';
      } catch (e) {
        out.innerHTML = '<div class="status-fail">' + esc(e.message) + '</div>';
        out.style.display = 'block';
      }
    }

    async function runValidate() {
      const btn = document.getElementById('validateBtn');
      const out = document.getElementById('output');
      btn.disabled = true; btn.textContent = 'Validating...';
      try {
        const res = await fetch('/api/demo/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            xml: document.getElementById('xmlInput').value,
            profile: document.getElementById('profileSel').value
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Validation failed');
        const banner = data.valid
          ? '<div class="status-pass">VALID (' + esc(data.profile.toUpperCase()) + ' &middot; ' + esc(data.format) + ' &middot; ' + esc(data.checked_rules) + ' rules checked)</div>'
          : '<div class="status-fail">INVALID &mdash; ' + esc(data.error_count) + ' error(s), ' + esc(data.warning_count) + ' warning(s)</div>';
        const list = data.violations.length
          ? data.violations.map(v => '<div class="v-item ' + esc(v.severity) + '"><strong>[' + esc(v.rule_id) + ']</strong> (' + esc(v.field) + ') &mdash; ' + esc(v.message) + '</div>').join('')
          : '<p style="color:#6ee7b7;margin:0;">All EN 16931 / profile business rules, totals, and checksums passed.</p>';
        out.innerHTML = banner + list + '<details style="margin-top:12px;"><summary style="cursor:pointer;color:var(--muted);font-size:0.86rem;">Normalized JSON &amp; raw API output</summary><pre><code>' + esc(JSON.stringify(data, null, 2)) + '</code></pre></details>';
        out.style.display = 'block';
      } catch (err) {
        out.innerHTML = '<div class="status-fail">' + esc(err.message) + '</div>';
        out.style.display = 'block';
      } finally {
        btn.disabled = false; btn.textContent = 'Validate XML';
      }
    }
  </script>
</body>
</html>`;
}
