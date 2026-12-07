# Catalog controls — first implementation

These controls are business configuration, not a determination that a product or transaction is lawful. Checkout remains disabled. No payment capability, jurisdiction decision engine, booking backend, multi-tenant isolation, or compliance certification is introduced.

## Product states

`isPublished` remains the query-compatible visibility field. Unpublished products are drafts. Published products carry `catalogStatus`: `INQUIRY_ONLY`, `AVAILABLE`, or `PAUSED`. `DRAFT` is also accepted only for unpublished records. New and legacy records default to inquiry-only, never available. Unknown status values fail closed for selection. Publishing still requires the existing product details; saving a draft needs a title.

Android and desktop share the owner editor, status filters and product notices. Web normalizes the same statuses. Inquiry-only and paused products remain visible but cannot be newly selected for a cart. Inquiry-only is descriptive: this change does not yet add an inquiry submission endpoint or scheduling service.

## Backend enforcement

Firestore rules, rather than the stub Ktor server, are this repository's active enforcement layer. The existing verified owner email remains the sole catalog administrator. Client admin detection now also requires a verified email. No privileges are granted by editable customer profile fields. This is still a single-business deployment; a proper server-managed role/membership design is a separate prerequisite for multiple business customers.

Both `product` and legacy `products` collections hide unpublished records from non-admins and validate status, numeric limits and visibility on writes. A customer catalog query must constrain `isPublished == true`. Old legacy plural-collection queries without that constraint must be updated before deploying the rules.

Changed cart writes validate current products, requiring explicit AVAILABLE status, publication, positive integer quantities up to 10, and stock sufficient for each line. New cart writes are limited to nine lines, leaving one rule document lookup for the account-deletion guard. Existing unchanged selections may be removed even after pausing; malformed historical carts can always be cleared. Profile edits do not force cart migration. New customer profiles cannot smuggle in preselected cart contents. Cart selection is not a stock reservation; duplicated product lines, pack-size changes and simultaneous clients require a future authoritative checkout transaction. Client order creation remains denied under both collection spellings. Do not enable payments using these cart checks alone.

## Read-only catalog backup

Run `node scripts/export-catalog.cjs [output-directory]` with `MZ_FIREBASE_PROJECT_ID` and a short-lived verified owner Firebase ID token in `MZ_FIREBASE_ID_TOKEN`. Obtain the token through an approved sign-in flow; never commit, paste into logs, or embed it in a URL. The script reads both catalog collections through Firestore REST under the caller's normal rules. It follows pagination, retains raw typed document fields and timestamps, and writes a JSON snapshot with a SHA-256 sidecar only after all collection reads succeed. It never writes to Firestore and never exports the token. Files use unique names and refuse overwrite. Windows file access follows the output directory's ACL.

This is a catalog snapshot, not a complete database backup: subcollections, customer records, orders, Firebase Storage originals, authentication accounts and security configuration are excluded. Verify the snapshot and retain a managed Firestore backup before production changes. The catalog snapshot and rules deployment completed on 2026-12-07; see SECURITY_DEPLOYMENT.md. A full database export was not performed.

## Rollout reference

The rules rollout is complete. See [deployment evidence](SECURITY_DEPLOYMENT.md) for the verified production release and billing scope.

1. Back up the deployed rules, catalog and full production database through existing administrative backup procedures.
2. Test against a staging copy. Audit malformed legacy fields (missing stock, negative price, long titles); new validated writes may require correcting these. Missing status stays inquiry-only in old documents; no automatic data migration runs.
3. Ship updated Android/desktop/web clients first. Check owner email verification, edit/save/reload, status filters, two concurrent clients, stale cart handling and cart removal. Existing clients may receive denied cart-write errors after rules deploy.
4. Review and deploy the rules separately to the intended Firebase project. Keep checkout off. Never use the emulator test config as a production deployment configuration.
5. Confirm server rejection of direct non-admin writes and unavailable cart additions. Preserve new status data if rolling back a client; do not roll back to permissive rules to suppress errors.

## Validation

- `npm ci --ignore-scripts` and `npm test` in `rules-tests` run against `demo-mzbotanicals` only. No production credentials are required.
- `node --test scripts/export-catalog.test.cjs` exercises backup pagination, authorization failures and lossless field retention with mocked responses.
- `npm test` and `npm run build` in `webStorefront` check web behavior.
- `gradlew :shared:desktopTest :composeApp:compileKotlinDesktop :composeApp:compileDebugKotlinAndroid` checks shared models and native compilation.

Next priorities: immutable server-generated catalog audit history; trusted staff roles and tenant isolation; authenticated inquiry workflow; scheduling integration; full backup/restore drill. Their implementation and deployment are not claimed by this change.
