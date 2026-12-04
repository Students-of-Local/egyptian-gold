TITLE: invoice-export: use period decimals and quote fields

The nightly invoice export wrote amounts with a comma as the decimal separator for German and French locales, breaking the accounting import.

## Format amounts with a period regardless of locale
The exporter now writes every amount with a period and exactly two decimals, regardless of the customer's locale. Previously, `de-DE` and `fr-FR` locales produced comma decimal separators, which broke the accounting import.

## Quote fields containing commas or line breaks
The exporter now quotes any field that contains a comma or a line break. Before this change, it only quoted fields that contained a double quote, leaving commas and line breaks unquoted.

## Testing
Unit tests cover amount formatting for `de-DE` and `fr-FR` and quoting for a customer name with a comma. The export ran against last week's staging data and the row count matched, though it has not run against production data. To check by hand, run the unit tests and export a sample with a `de-DE` or `fr-FR` customer and a customer name containing a comma.

## Risk
Files already sitting in the bucket from past nights are not fixed by this change. Production data remains untested, and any reader expecting locale comma decimals or unquoted commas and line breaks will see the new format.
