#!/usr/bin/env node

import { createHash, sign } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(new URL("..", import.meta.url).pathname);
const privateKeyPath = process.env.SPACE_INTEGRATIONS_CATALOG_PRIVATE_KEY;
if (!privateKeyPath) {
  console.error("Set SPACE_INTEGRATIONS_CATALOG_PRIVATE_KEY to the signing key path.");
  process.exit(2);
}

const packages = [
  {
    id: "feishu.docs",
    directory: "official/feishu-docs",
    artifact: "feishu.docs-0.0.2-preview.1.spaceintegration.zip",
    maintainer: "Space Text",
  },
  {
    id: "google.docs",
    directory: "official/google-docs",
    artifact: "google.docs-0.0.2-preview.1.spaceintegration.zip",
    maintainer: "Space Text",
  },
  {
    id: "google.drive-files",
    directory: "official/google-drive",
    artifact: "google.drive-files-0.0.2-preview.1.spaceintegration.zip",
    maintainer: "Space Text",
  },
];

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

const entries = [];
for (const definition of packages) {
  const directory = resolve(root, definition.directory);
  const archive = await readFile(resolve(directory, definition.artifact));
  const manifest = JSON.parse(
    await readFile(resolve(directory, "dist/integration.json"), "utf8"),
  );
  if (manifest.id !== definition.id) {
    throw new Error(`Integration ID mismatch: ${definition.id}`);
  }
  const bundle = manifest.files["integration.js"];
  if (!bundle?.sha256) {
    throw new Error(`Missing bundle digest: ${definition.id}`);
  }
  entries.push({
    integrationID: manifest.id,
    packageVersion: manifest.packageVersion,
    hostAPIVersion: manifest.hostAPIVersion,
    downloadURL: `https://raw.githubusercontent.com/spacetextapp/SpaceTextIntegrations/main/${definition.directory}/${definition.artifact}`,
    archiveByteLength: archive.byteLength,
    artifactDigest: sha256(archive),
    bundleDigest: bundle.sha256,
    displayName: manifest.displayName,
    description: manifest.description,
    maintainer: definition.maintainer,
  });
}

const issuedAt = Math.floor(Date.now() / 1000);
const payload = Buffer.from(JSON.stringify({
  formatVersion: 1,
  catalogID: "spacetext-official-integrations-v1",
  version: 4,
  issuedAt,
  expiresAt: issuedAt + 30 * 24 * 60 * 60,
  entries,
  withdrawals: [],
}), "utf8");
const domain = Buffer.from("SpaceText.IntegrationCatalog.v1\0", "utf8");
const privateKey = await readFile(privateKeyPath, "utf8");
const signature = sign(null, Buffer.concat([domain, payload]), privateKey);
const keyID = (await readFile(resolve(root, "keys/catalog.keyID"), "utf8")).trim();
const envelope = {
  keyID,
  payloadBase64: payload.toString("base64"),
  signature: signature.toString("base64"),
};

await writeFile(resolve(root, "catalog/catalog.json"), `${JSON.stringify(envelope, null, 2)}\n`);
console.log(`catalog: catalog/catalog.json entries=${entries.length} expiresAt=${expiresAtString(payload)}`);

function expiresAtString(payload) {
  return new Date(JSON.parse(payload.toString("utf8")).expiresAt * 1000).toISOString();
}
