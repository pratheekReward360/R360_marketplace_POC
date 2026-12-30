import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";

function getSalt() {
  return process.env.NEXT_PUBLIC_SHA_HASH_SALT || "";
}

export function sha256Hex(input: string) {
  const salt = getSalt();
  const normalized = `${salt}:${input}`;
  const bytes = new TextEncoder().encode(normalized);
  return bytesToHex(sha256(bytes));
}
