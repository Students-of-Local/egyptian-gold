TITLE: invoices: use period decimals and quote commas and line breaks

The nightly invoice export broke the accounting import for German and French customers.

## Exporter writes amounts with a period and two decimals
The exporter now writes every amount with a period and exactly two decimals regardless of locale. Before this change, it wrote a comma decimal separator for German and French customer locales, breaking the accounting import.

## Exporter quotes fields containing commas or line breaks
The exporter now quotes any field with a comma, a line break, or a double quote. Previously, it only quoted fields with a double quote. Unquoted commas or line breaks in values like customer names could split columns or rows on import.

## Testing
Unit tests check `de-DE` and `fr-FR` amount formatting and quoting for a customer name with a comma. Running the export against last week's staging data produced a matching row count. To verify by hand, export `de-DE` and `fr-FR` invoices and an invoice with a comma or line break in a field, then check that amounts use a period with two decimals and those fields are quoted.

## Risk
This change does not fix existing files in the bucket from past nights. The exporter has not run against production data yet, and downstream readers will now see period decimals for all locales and quoted values for fields with commas or line breaks.
