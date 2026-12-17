// Generates src/generated/openapi.ts from the public InvoiceXML OpenAPI document.
//
// Usage: npm run generate [-- <path-or-url>]
// Default source: https://api.invoicexml.com/v1/openapi
//
// Only the schemas this package exposes are kept (the EN 16931 InvoiceDocument
// model, the create options, the validation verdict and the error body); paths
// are dropped, so the generated file carries no endpoint the package does not wrap.
import { readFile, writeFile } from "node:fs/promises";
import openapiTS, { astToString } from "openapi-typescript";

const source = process.argv[2] ?? "https://api.invoicexml.com/v1/openapi";
const target = new URL("../src/generated/openapi.ts", import.meta.url);
const roots = ["InvoiceDocument", "InvoiceOptions", "ValidationResponse", "ApiProblemDetails"];

const spec = JSON.parse(
  /^https?:/.test(source)
    ? await (await fetch(source)).text()
    : await readFile(source, "utf8"),
);
const all = spec.components.schemas;

// Keep every schema reachable from the roots.
const keep = new Set();
const walk = (name) => {
  if (keep.has(name) || !all[name]) return;
  keep.add(name);
  JSON.stringify(all[name]).replace(/#\/components\/schemas\/(\w+)/g, (_, ref) => walk(ref));
};
roots.forEach(walk);

const schemas = Object.fromEntries([...keep].sort().map((name) => [name, structuredClone(all[name])]));

// Payee bank accounts: the API takes a `paymentAccounts` list. It is added here
// while the live document lacks it. The single-account fields from before the list
// are no longer in the document, but this package still accepts them (the client
// moves them into the first entry), so they stay typed and deprecated.
const nullableString = { type: ["null", "string"] };
schemas.PaymentAccount ??= {
  type: "object",
  required: ["paymentAccountIdentifier"],
  properties: { paymentAccountIdentifier: { type: "string" }, paymentAccountName: nullableString, bic: nullableString },
};
const payment = schemas.PaymentDetails.properties;
payment.paymentAccounts ??= { type: ["null", "array"], items: { $ref: "#/components/schemas/PaymentAccount" } };
payment.paymentAccounts.description =
  "The payee's bank accounts, in the order they are listed. The first one is the main account, the one the payment QR code points at.";
for (const field of ["paymentAccountIdentifier", "paymentAccountName", "bic"]) {
  payment[field] = { ...nullableString, deprecated: true, description: `Use \`paymentAccounts[0].${field}\` instead.` };
}

// PDF/A-3 check of a hybrid PDF: the verdict's `pdfaValid` and the `pdfa` layer of a
// finding are added here while the live document lacks them.
schemas.ValidationResponseData.properties.pdfaValid ??= {
  type: ["null", "boolean"],
  description:
    "Hybrid PDF endpoints only (`facturx`, `zugferd`, and `order-x` for a PDF upload): whether the PDF file itself is a valid PDF/A-3, the file format the hybrid standards build on. `false` makes the verdict invalid and lists each broken PDF/A-3 rule in `errors`. `null` when the file was not checked; the verdict then covers the XML alone.",
};
const layer = schemas.ValidationFinding.properties.layer;
if (!layer.description?.includes("`pdfa`")) {
  layer.description =
    "Validation layer the finding came from: `xsd`, `en16931` or `cius` for the rules on the XML, `pdfa` for the PDF/A-3 rules on the PDF file of a hybrid. `null` for findings outside these layers.";
}

// Option descriptions are written for the whole API; this package documents
// the options it supports on its own method signatures instead.
for (const property of Object.values(schemas.InvoiceOptions?.properties ?? {})) {
  delete property.description;
  for (const variant of property.oneOf ?? []) delete variant.description;
}

// Business term codes are an internal detail of the API's model: the finding's
// btCodes and the report row's code stay reachable at runtime, but untyped.
for (const [name, field] of [["ValidationFinding", "btCodes"], ["InvoiceReportRow", "code"]]) {
  const schema = schemas[name];
  if (!schema) continue;
  delete schema.properties[field];
  schema.required = (schema.required ?? []).filter((r) => r !== field);
  schema.additionalProperties = true;
}
const btCode = /\bB[TG]-?(\d|x\b)|business term/i;
const dropBtDocs = (node) => {
  if (!node || typeof node !== "object") return;
  if (typeof node.description === "string" && btCode.test(node.description)) delete node.description;
  Object.values(node).forEach(dropBtDocs);
};
dropBtDocs(schemas);

// Example values from other formats (Peppol rule ids and profiles) are left out of the docs.
const dropOtherFormats = (node) => {
  if (!node || typeof node !== "object") return;
  if (typeof node.description === "string") node.description = node.description.replace(/`[^`]*peppol[^`]*`,\s*/gi, "");
  Object.values(node).forEach(dropOtherFormats);
};
dropOtherFormats(schemas);

// These descriptions cover endpoints outside this package or server internals;
// the package documents the same types on its own exports.
delete schemas.InvoiceOptions?.description;
delete schemas.ValidationResponse?.description;
delete schemas.ApiProblemDetails?.description;
delete schemas.ApiProblemDetails?.properties?.invoiceData?.description;

const pruned = {
  openapi: spec.openapi,
  info: { title: spec.info.title, version: spec.info.version },
  paths: {},
  components: { schemas },
};

// A schema default is what the API applies when the caller omits the field, so it
// must not make the field required (openapi-typescript's default would).
const ast = await openapiTS(pruned, { exportType: false, alphabetize: true, defaultNonNullable: false });
const header =
  "// Generated by tools/generate-types.mjs from the InvoiceXML OpenAPI document.\n" +
  "// Do not edit by hand. Run `npm run generate` to refresh.\n\n";
const output = header + astToString(ast);

// Guard: the published types carry no business term codes, no other formats and no em dashes.
for (const [label, pattern] of [["business term code", /\bB[TG]-\d/], ["Peppol mention", /peppol/i], ["em dash", new RegExp(String.fromCharCode(0x2014))]]) {
  const hit = output.match(new RegExp(`.*${pattern.source}.*`));
  if (hit) throw new Error(`Generated types contain a ${label}: ${hit[0].trim()}`);
}
await writeFile(target, output);
console.log(`Wrote ${keep.size} schemas to ${target.pathname}`);
