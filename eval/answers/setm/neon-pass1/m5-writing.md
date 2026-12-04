TITLE: invoices: use period decimals and quote commas and line breaks

The nightly invoice export broke accounting imports for German and French customers by writing comma decimal separators.

## Write amounts with a period and two decimals

The exporter now writes every amount with a period and exactly two decimals, regardless of customer locale. Before, German and French locales produced comma decimals, causing accounting imports to fail.

## Quote fields with commas or line breaks

The exporter now quotes any field containing a comma, a line break, or a double quote. Before, it quoted only fields with a double quote, so unquoted commas or line breaks could split fields or rows on import.

## Testing

New unit tests check that the exporter writes `de-DE` and `fr-FR` amounts with a period and two decimals and quotes a customer name with a comma. Running the export against last week's staging data produced a matching row count. To verify by hand, run the exporter on `de-DE` and `fr-FR` records and fields containing a comma or line break, then confirm it writes amounts with a period and two decimals and quotes those fields.

## Risk

This change does not fix files already in the bucket from past nights, and the exporter has not yet run against production data. Any downstream consumer expecting comma decimals or unquoted commas and line breaks will now receive period decimals and quoted fields.
