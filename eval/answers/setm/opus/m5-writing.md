Here's a PR description you can paste in:

---

## Fix locale-dependent decimal separator in nightly invoice export

### Problem
When a customer's locale was German (de-DE) or French (fr-FR), the nightly invoice export wrote amounts with a comma as the decimal separator (e.g. `1234,50` instead of `1234.50`). The import on the accounting side expects a period, so these rows broke the import.

### Changes
- **Amount formatting:** Amounts are now always written with a period as the decimal separator and exactly two decimal places, whatever the customer's locale.
- **CSV quoting:** Any field that contains a comma or a line break is now quoted. Before, only fields containing a double quote were quoted. This means a value like a customer name with a comma in it could shift columns.

### Testing
- Added unit tests for:
  - de-DE amount formatting
  - fr-FR amount formatting
  - A customer name containing a comma
- Ran the export against **last week's staging data**. The row count matched what we expected.

### Not covered / known gaps
- ⚠️ **Not yet run against production data.** So far it has only been checked against staging.
- ⚠️ **Past export files are not fixed.** Files from previous nights that are already in the bucket still have the bad formatting. They need a separate backfill or re-export if accounting needs them.

### Reviewer notes
- The quoting change affects every row, not just rows for German and French customers. Any field with a comma or line break will now show up quoted in the output. That follows standard CSV behavior, but anything downstream that parses these files naively may need checking.

---

You could also add a follow-up ticket link for the backfill and say who will run the first production export. That way the two gaps have an owner.
