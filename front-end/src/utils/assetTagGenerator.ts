export interface AssetTagCandidate {
  assetTag?: string;
}

/**
 * Automatically inspects all existing asset tags, identifies the highest sequence number,
 * and generates the next available sequential asset tag (e.g., AST-003 -> AST-004).
 *
 * @param existingAssets Array of assets with assetTag property
 * @param preferredPrefix Prefix to use if none found, defaults to 'AST-'
 * @returns Next sequential asset tag
 */
export function generateNextAssetTag(
  existingAssets: AssetTagCandidate[],
  preferredPrefix = 'AST-'
): string {
  if (!existingAssets || existingAssets.length === 0) {
    return `${preferredPrefix}001`;
  }

  // Match tags with prefix + number: e.g. "AST-001", "AST_042", "IT-105", "LAP002"
  const tagRegex = /^([A-Za-z]+[-_]?)(0*)(\d+)$/;

  const parsedItems: { prefix: string; num: number; padLen: number; fullTag: string }[] = [];

  for (const asset of existingAssets) {
    if (!asset.assetTag) continue;
    const tag = asset.assetTag.trim();
    const match = tag.match(tagRegex);
    if (match) {
      const prefix = match[1];
      const fullDigits = match[2] + match[3];
      const num = parseInt(match[3], 10);
      parsedItems.push({
        prefix,
        num,
        padLen: fullDigits.length,
        fullTag: tag
      });
    }
  }

  // 1. Try matching preferredPrefix (case-insensitive)
  const targetPrefixUpper = preferredPrefix.toUpperCase();
  const matchedPreferred = parsedItems.filter(
    item => item.prefix.toUpperCase() === targetPrefixUpper
  );

  if (matchedPreferred.length > 0) {
    let maxNum = 0;
    let maxPadLen = 3;

    for (const item of matchedPreferred) {
      if (item.num > maxNum) {
        maxNum = item.num;
        maxPadLen = Math.max(item.padLen, maxPadLen);
      }
    }

    const nextNum = maxNum + 1;
    // Format next tag with preserved padding
    let nextTag = `${preferredPrefix}${String(nextNum).padStart(maxPadLen, '0')}`;

    // Safety check: ensure nextTag is not somehow duplicate (e.g. if gaps exist)
    const existingTagSet = new Set(existingAssets.map(a => a.assetTag?.trim().toLowerCase()));
    let candidateNum = nextNum;
    while (existingTagSet.has(nextTag.toLowerCase())) {
      candidateNum++;
      nextTag = `${preferredPrefix}${String(candidateNum).padStart(maxPadLen, '0')}`;
    }

    return nextTag;
  }

  // 2. If no assets match preferredPrefix, check if existing assets share another dominant prefix
  if (parsedItems.length > 0) {
    const prefixFrequency = new Map<string, number>();
    for (const item of parsedItems) {
      prefixFrequency.set(item.prefix, (prefixFrequency.get(item.prefix) || 0) + 1);
    }

    let dominantPrefix = preferredPrefix;
    let maxCount = 0;
    for (const [pfx, count] of prefixFrequency.entries()) {
      if (count > maxCount) {
        maxCount = count;
        dominantPrefix = pfx;
      }
    }

    const dominantItems = parsedItems.filter(item => item.prefix === dominantPrefix);
    let maxNum = 0;
    let maxPadLen = 3;

    for (const item of dominantItems) {
      if (item.num > maxNum) {
        maxNum = item.num;
        maxPadLen = Math.max(item.padLen, maxPadLen);
      }
    }

    let nextNum = maxNum + 1;
    let nextTag = `${dominantPrefix}${String(nextNum).padStart(maxPadLen, '0')}`;

    const existingTagSet = new Set(existingAssets.map(a => a.assetTag?.trim().toLowerCase()));
    while (existingTagSet.has(nextTag.toLowerCase())) {
      nextNum++;
      nextTag = `${dominantPrefix}${String(nextNum).padStart(maxPadLen, '0')}`;
    }

    return nextTag;
  }

  // 3. Fallback when no pattern matches
  return `${preferredPrefix}001`;
}
