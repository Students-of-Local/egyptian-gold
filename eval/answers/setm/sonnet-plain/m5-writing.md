**Fix locale-dependent amounts and field quoting in nightly invoice export**

**Problem**

The nightly invoice export wrote amounts with a comma as the decimal separator when the customer's locale was German or French. This broke the import on the accounting side.

**Changes**

- Amounts are now always written with a period and exactly two decimals, regardless of locale.
- Fields containing a comma or a line break are now quoted. Previously, only fields containing a double quote were quoted.

**Testing**

- Added unit tests for `de-DE` and `fr-FR` amounts.
- Added a unit test for a customer name containing a comma.
- Ran the export against last week's staging data, and the row count matched.

**Not covered**

- The export has **not** been run against production data.
- Files already in the bucket from past nights are **not** fixed by this change. Any affected files remain as they were written.
