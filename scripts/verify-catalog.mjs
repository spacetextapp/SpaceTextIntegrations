#!/usr/bin/env node

import { createHash, createPublicKey, verify } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(new URL("..", import.meta.url).pathname);
const envelope = JSON.parse(await readFile(resolve(root, "catalog/catalog.json"), "utf8"));
const keyID = (await readFile(resolve(root, "keys/catalog.keyID"), "utf8")).trim();
const publicKeyBase64 = (
  await readFile(resolve(root, "keys/catalog-signing.ed25519.public-key"), "utf8")
).trim();
if (envelope.keyID !== keyID) throw new Error("Catalog key ID mismatch");

const payload = Buffer.from(envelope.payloadBase64, "base64");
const signature = Buffer.from(envelope.signature, "base64");
const rawKey = Buffer.from(publicKeyBase64, "base64");
if (rawKey.byteLength !== 32) throw new Error("Catalog public key is not 32 bytes");
const publicKey = createPublicKey({
  key: Buffer.concat([
    Buffer.from("302a300506032b6570032100", "hex"),
    rawKey,
  ]),
  format: "der",
  type: "spki",
});
const domain = Buffer.from("SpaceText.IntegrationCatalog.v1\0", "utf8");
if (!verify(null, Buffer.concat([domain, payload]), publicKey, signature)) {
  throw new Error("Catalog signature is invalid");
}

const document = JSON.parse(payload.toString("utf8"));
if (document.catalogID !== "spacetext-official-integrations-v1") {
  throw new Error("Catalog ID mismatch");
}
if (!(document.expiresAt > Math.floor(Date.now() / 1000))) {
  throw new Error("Catalog is expired");
}
for (const entry of document.entries) {
  const relative = new URL(entry.downloadURL).pathname.replace(
    "/spacetextapp/SpaceTextIntegrations/main/",
    "",
  );
  const archive = await readFile(resolve(root, relative));
  const digest = createHash("sha256").update(archive).digest("hex");
  if (archive.byteLength !== entry.archiveByteLength || digest !== entry.artifactDigest) {
    throw new Error(`Archive identity mismatch: ${entry.integrationID}`);
  }
  const manifest = JSON.parse(
    await readFile(resolve(root, relative.replace(/\/[^/]+$/, "/dist/integration.json")), "utf8"),
  );
  if (
    manifest.id !== entry.integrationID ||
    manifest.packageVersion !== entry.packageVersion ||
    manifest.files["integration.js"].sha256 !== entry.bundleDigest
  ) {
    throw new Error(`Manifest identity mismatch: ${entry.integrationID}`);
  }
}

console.log(`catalog verified: entries=${document.entries.length} expiresAt=${new Date(document.expiresAt * 1000).toISOString()}`);
