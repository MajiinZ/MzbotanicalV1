# Firestore security deployment

Deployed to `killrsgenetics-461300` on 2026-12-07. Release: `projects/killrsgenetics-461300/rulesets/b0d7ebb2-a05d-4f09-8a26-1e1ff203d32f`. Retrieved deployed source and verified it matches this repository. Anonymous reads of customer, private store configuration, and order documents returned HTTP 403.

Validation: 13 Firestore emulator tests and 14 web tests passed. Catalog protections were merged into the deployed baseline, preserving account deletion guards, verification requests, server-owned orders, public configuration validation, and the prohibition on deleting singular product records. New cart writes allow up to nine selections, reserving one rule lookup for the account guard. Existing selections can still be removed.

Previous rules and eight catalog documents were saved locally under the ignored `catalog-backups/` directory. No catalog or customer data was changed. A full database backup was not performed because this release changes only rules.

## Billing scope

MZBotanicals sells software to businesses; it does not collect payments for customer cannabis sales. Live software billing remains disabled until a processor explicitly accepts that business model and an approved merchant account is configured. The existing local demo checkout is not a live payment system. Do not connect software billing to the seed-product cart.
