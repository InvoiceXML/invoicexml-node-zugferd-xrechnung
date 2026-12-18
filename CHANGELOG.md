# Changelog

## 1.7.0

- `validateZugferd` reports the PDF/A-3 check of the PDF file itself: `data.pdfaValid` is `true`, `false`, or `null` when the file was not checked. A file that is not a valid PDF/A-3 makes the invoice invalid, and each broken PDF/A-3 rule is a finding with the layer `pdfa` and a rule id like `PDFA-6.3.2-1`.
- Types regenerated from the API schema: `PaymentAccount.paymentAccountIdentifier` is `string | null`.

## 1.6.0

- Add `paymentAccounts` to `paymentDetails` for several payee bank accounts: the first one is the main account, the one the payment QR code points at. Add the `PaymentAccount` type.
- Migration: `paymentAccountIdentifier`, `paymentAccountName` and `bic` on `PaymentDetails` are deprecated; use `paymentAccounts[0]` instead. They will be removed in the next major version.
- `createCii` takes the `schema` option (`CiiSchema`): "d16b" (the default) validates the CII against the generic UN/CEFACT CII D16B schema, "zugferd" or "facturx" against the ZUGFeRD / Factur-X schema of the declared profile.
- `paymentDetails` gains `creditorIdentifier` and `debitedAccountIdentifier`, so a SEPA direct debit invoice can state the creditor identifier and the debited IBAN.

## 1.5.0

- Add `extractMeta`, which tells what a file is (a ZUGFeRD or Factur-X PDF, a CII or UBL e-invoice with XRechnung included, or a regular PDF or other file), with the declared profile, the validation endpoint to call next and whether the invoice embeds attachments. A file that is no e-invoice is a normal result, not an error.
- Add the `detect-file-type` example: detect a file and validate an e-invoice with the matching method.
- `InvoiceTypeCode` admits `261` (self-billed credit note) and `500` (self-billed prepayment invoice).
- Types regenerated from the API schema: `InvoiceDocument` gains `contractReference`, `InvoiceOptions` gains `includeQrCode`, `logo` and `validationLanguage`, and a line price's `netPrice` is optional (the API derives it from the gross price and discount).
