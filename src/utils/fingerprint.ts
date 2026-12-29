import { CryptoDigestAlgorithm, digest } from 'expo-crypto';

/** The same for the same bytes, and different for any others. */
export async function fingerprint(bytes: Uint8Array): Promise<string> {
  const result = await digest(CryptoDigestAlgorithm.SHA256, new Uint8Array(bytes));
  return [...new Uint8Array(result)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
