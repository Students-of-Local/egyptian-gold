**Title:** Fix nightly invoice export decimal formatting and field quoting

## Summary

Fixes the nightly invoice export so amounts always use a period with two decimal places regardless of locale, and fields containing commas or line breaks are quoted. Previously, German and French customer locales produced comma decimal separators that broke the accounting import, and only fields containing a double quote were quoted.

## Changes

- Update the exporter to always format amounts with a period decimal separator and exactly two decimal places, regardless of customer locale.
- Update field quoting to quote any field containing a comma or a line break (previously only fields containing a double quote were quoted).
- Add unit tests for `de-DE` and `fr-FR` amounts and for a customer name containing a comma.

## Testing

- Added unit tests covering `de-DE` amounts, `fr-FR` amounts, and a customer name with a comma.
- Ran the export against last week's staging data; the row count matched.
- Not run against production data.

## Notes

- Existing export files from previous nights that are already in the bucket are not fixed by this change.
