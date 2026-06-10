import { validateProfile } from "../shared/profile";
import type { CandidateProfile } from "../shared/types";
import { decryptProfile, encryptProfile, type EncryptedVaultPayload } from "./crypto";

const VAULT_KEY = "btsEncryptedVaultV1";

export async function hasVault(): Promise<boolean> {
  const record = await chrome.storage.local.get([VAULT_KEY]);
  return Boolean(record[VAULT_KEY]);
}

export async function saveProfileToVault(profile: CandidateProfile, passphrase: string): Promise<void> {
  const valid = validateProfile(profile);
  const encrypted = await encryptProfile(valid, passphrase);
  await chrome.storage.local.set({ [VAULT_KEY]: encrypted });
}

export async function loadProfileFromVault(passphrase: string): Promise<CandidateProfile> {
  const record = await chrome.storage.local.get([VAULT_KEY]);
  const payload = record[VAULT_KEY] as EncryptedVaultPayload | undefined;
  if (!payload) throw new Error("No encrypted vault found.");
  return validateProfile(await decryptProfile(payload, passphrase));
}

export async function deleteVault(): Promise<void> {
  await chrome.storage.local.remove([VAULT_KEY]);
}
