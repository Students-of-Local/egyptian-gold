TITLE: invoice-export: write period decimals and quote commas, line breaks

The accounting import broke because the nightly invoice export wrote amounts with a comma as the decimal separator for customers with a German or French locale.

## Amounts use a period and two decimals in every locale
The exporter now writes every amount with a period and exactly two decimals, whatever the customer's locale. Before, German and French locales produced comma decimals, which the accounting import could not read.

## Fields with commas or line breaks are quoted
The exporter now quotes any field containing a comma or a line break. Previously it quoted only fields containing a double quote.

## Testing
Unit tests cover amounts under `de-DE` and `fr-FR`, and a customer name containing a comma. An export of last week's staging data had a matching row count. The export has not been run against production data.

To check by hand, export invoices for a German or French customer and confirm amounts look like `1234.50`. Then confirm that a customer name containing a comma is wrapped in quotes.

## Risk
Files already in the bucket from past nights are not fixed by this change. Anything that expects locale-formatted amounts or unquoted fields in the export will now see different output.
