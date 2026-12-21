# GRD-SAMPLE-LABEL-CREATOR download filenames

In Tools → Sample Labels, **Download PDF** names the previewed file
`AveryLabel_GRDSample_15559_15560_15561_15562.pdf` for that four-sample batch.
Each number appears once in batch order, regardless of ingredient count, copies
or sheet placement. If the name exceeds 240 characters, the filename replaces
whole trailing numbers with a count such as `_plus12.pdf`. All labels remain
in the PDF.

The dashboard attaches the name to the browser File created from the PDF
response. The direct API response, PDF layout and print settings are unchanged.
Admin Help explains the filename in **Preview and print sample labels**.

## Verification

- `pnpm check` passed, including 271 unit tests covering the dashboard.
  Filename cases include duplicate samples, batch order and 1,000 entries.
- `pnpm build` passed.
- `pnpm exec playwright test e2e/sample-labels.spec.ts e2e/help.spec.ts --workers=3`
  passed all 12 desktop and mobile checks. Download tests compare the browser's
  suggested filenames and the downloaded bytes against fixture PDFs. Help tests
  check Admin visibility, text wrapping and all three print guide markers.
