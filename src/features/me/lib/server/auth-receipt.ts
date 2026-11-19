import { createHmac, timingSafeEqual } from "node:crypto";

const signature = (
  authId: string,
  operation: string,
  expires: string,
  secret: string,
) => {
  return createHmac("sha256", secret)
    .update(`me-auth-confirmation:${authId}:${operation}:${expires}`)
    .digest("hex");
};

// Proof is issued only after the server receives a successful Auth response.
export const createAuthReceipt = (
  authId: string,
  operation: string,
  secret: string,
  now = Date.now(),
) => {
  const expires = String(now + 24 * 60 * 60 * 1000);

  return `${expires}.${signature(authId, operation, expires, secret)}`;
};

export const verifyAuthReceipt = (
  authId: string,
  operation: string,
  receipt: string,
  secret: string,
  now = Date.now(),
) => {
  if (receipt.length > 200) return false;

  const [expires, proof, extra] = receipt.split(".");

  if (
    !expires ||
    !proof ||
    extra ||
    !Number.isFinite(Number(expires)) ||
    Number(expires) < now
  ) {
    return false;
  }

  const expected = Buffer.from(signature(authId, operation, expires, secret));

  const actual = Buffer.from(proof);

  return actual.length === expected.length && timingSafeEqual(actual, expected);
};
