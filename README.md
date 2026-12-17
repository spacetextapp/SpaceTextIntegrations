# Space Text official integrations

This repository publishes the official File Sync integration catalog for Space Text. The catalog is signed, and every package archive is downloaded and verified against its manifest, archive digest, bundle digest, allowed origins, and explicit user installation review.

Official integrations are never installed by default. A user must open Settings, choose File Sync, switch to Discover, review permissions, and install the package.

## Packages

| Package | Integration ID | Capability | Scope |
| --- | --- | --- | --- |
| [Feishu Docs](official/feishu-docs) | `feishu.docs` | Two-way sync | Approved text snapshots in Feishu Cloud Docs |
| [Google Docs](official/google-docs) | `google.docs` | One-way publish | Approved text snapshots to Google Docs |
| [Google Drive](official/google-drive) | `google.drive-files` | Two-way sync | Approved native-file media content |

Each package directory contains the TypeScript source, the deterministic `dist` bundle, and the `.spaceintegration.zip` artifact referenced by `catalog/catalog.json`. Source and artifacts are currently preview version `0.0.1-preview.1`.

## Trust model

`catalog/catalog.json` is an Ed25519-signed envelope. The host pins the key ID, raw public key, catalog ID, and HTTPS origin. Package downloads come only from `https://raw.githubusercontent.com`. A signed catalog entry does not grant runtime permissions; installation still shows the requested network origins and account access, and sync writes remain subject to host authorization.

The public key is stored as raw 32-byte Ed25519 key material encoded with standard Base64:

```text
keys/catalog-signing.ed25519.public-key
```

The private signing key is not stored in this repository. Keep it in a secure local key store, rotate the pinned key through a new host release before retiring the old key, and publish catalog withdrawals when an artifact must be revoked.

## Build and release

Build official packages with the pinned SDK, then rebuild the catalog:

```sh
node cli/index.mjs check official/feishu-docs
node cli/index.mjs check official/google-docs
node cli/index.mjs check official/google-drive
SPACE_INTEGRATIONS_CATALOG_PRIVATE_KEY=/secure/path/catalog-signing.ed25519.pem \
  node scripts/build-catalog.mjs
```

The catalog script hashes the exact committed archives and signs for 30 days. Renew the catalog before expiry with a new signed payload. Never edit `catalog/catalog.json` by hand.

## Current preview limits

The Feishu and Google adapters cover approved text or native-file content. They do not yet map all rich formatting, comments, permissions, tables, or folder structures. OAuth is managed by the Space Text host with PKCE S256 for Google and device registration for Feishu. Real-platform conditional writes and account connection acceptance must be completed before promoting these packages beyond preview.
