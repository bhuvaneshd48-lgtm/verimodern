import type { VerificationManifest } from '../types/verimodern';

export function truncateHash(hash: string, prefix = 10, suffix = 8): string {
  if (!hash || hash.length <= prefix + suffix + 3) return hash;
  return `${hash.slice(0, prefix)}…${hash.slice(-suffix)}`;
}

/**
 * Produces a deterministic 1-byte mutated copy of a signed manifest so judges
 * can prove Ed25519 + SHA-256 verification immediately rejects any tampering.
 */
export function simulateOneByteTamper(
  manifest: VerificationManifest
): VerificationManifest {
  const cloned: VerificationManifest = JSON.parse(JSON.stringify(manifest));
  const currentPct = cloned.gcov_c_branch_coverage_pct;
  const tamperedPct = Number((currentPct >= 99.9 ? currentPct - 0.1 : currentPct + 0.1).toFixed(1));
  cloned.gcov_c_branch_coverage_pct = tamperedPct;
  return cloned;
}

export function triggerManifestDownload(
  manifest: VerificationManifest,
  tampered: boolean
): void {
  const suffix = tampered ? '.tampered.manifest.json' : '.manifest.json';
  const blob = new Blob([JSON.stringify(manifest, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${manifest.module.replace(/\.c$/i, '')}${suffix}`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
