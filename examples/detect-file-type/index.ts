// Tells what a received file is, for example an attachment from an inbound mailbox: a ZUGFeRD
// PDF, an XRechnung or other CII or UBL XML, a regular PDF or any other file. For an e-invoice
// the answer names the validation to run next, and the example runs it with this client.

import { readFile } from "node:fs/promises";
import { InvoiceXmlError, ZugferdXRechnungClient, type ValidationResult } from "@invoicexml/zugferd-xrechnung";

// Replace these values with your own.
const API_KEY = "YOUR_API_KEY";
const FILE_PATH = "invoices/received-attachment.pdf";

const client = new ZugferdXRechnungClient({ apiKey: API_KEY });

// The validation routes this client wraps, by the value of `validateWith`.
const validators: Record<string, (file: Uint8Array) => Promise<ValidationResult>> = {
  "/v1/validate/zugferd": (file) => client.validateZugferd(file),
  "/v1/validate/xrechnung": (file) => client.validateXRechnung(file),
};

try {
  // Read the file first, so a wrong path stops the example before any API call.
  const file = await readFile(FILE_PATH);

  // 1. Ask what the file is. Any file type can be sent.
  const meta = await client.extractMeta(file);
  console.log(`type:           ${meta.type}`);
  console.log(`isEInvoice:     ${meta.isEInvoice}`);
  console.log(`syntax:         ${meta.syntax}`);
  console.log(`profile:        ${meta.profile}`);
  console.log(`validateWith:   ${meta.validateWith}`);
  console.log(`hasAttachments: ${meta.hasAttachments}`);

  if (!meta.isEInvoice || !meta.validateWith) {
    console.log("This file is no e-invoice, so there is nothing to validate.");
  } else {
    // 2. Run the validation the answer names, when this client wraps it.
    const validate = validators[meta.validateWith];
    if (!validate) {
      console.log(`Validate this file with ${meta.validateWith}; this package does not wrap that route.`);
    } else {
      const result = await validate(file);
      console.log(`${result.valid ? "Valid" : "Not valid"}. ${result.detail}`);
    }
  }
} catch (error) {
  process.exitCode = 1;
  if ((error as NodeJS.ErrnoException).code === "ENOENT") {
    console.log(`Could not find ${FILE_PATH}.`);
    console.log("Set FILE_PATH at the top of index.ts to a file on your machine.");
  } else if (error instanceof InvoiceXmlError) {
    // For example an invalid API key, or a PDF that cannot be opened.
    console.log(`The API refused the request: ${error.message}`);
  } else {
    throw error;
  }
}
