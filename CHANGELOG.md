# Changelog

## 1.5.0

- Add `extractMeta`, which tells what a file is (a ZUGFeRD or Factur-X PDF, a CII or UBL e-invoice with XRechnung included, or a regular PDF or other file), with the declared profile, the validation endpoint to call next and whether the invoice embeds attachments. A file that is no e-invoice is a normal result, not an error.
- Add the `detect-file-type` example: detect a file and validate an e-invoice with the matching method.
- `InvoiceTypeCode` admits `261` (self-billed credit note) and `500` (self-billed prepayment invoice).
- Types regenerated from the API schema: `InvoiceDocument` gains `contractReference`, `InvoiceOptions` gains `includeQrCode`, `logo` and `validationLanguage`, and a line price's `netPrice` is optional (the API derives it from the gross price and discount).
