import { resolveGameAssetPath } from "./local-game-archive.js";

export function getJavaScriptAssetReferences(source) {
  const references = new Set();
  const patterns = [
    /\bimport\s*\(\s*(["'])(\.\.?\/[^"']+)\1\s*\)/g,
    /\b(?:import|export)\s+(?:[^"'`;]*?\s+from\s*)?(["'])(\.\.?\/[^"']+)\1/g,
    /\bnew\s+URL\s*\(\s*(["'])([^"']+)\1\s*,\s*import\.meta\.url\s*\)/g
  ];

  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      references.add(match[2]);
    }
  }
  return [...references];
}

export function rewriteJavaScriptAssetReferences(source, currentPath, assetUrls) {
  const mapReference = reference => {
    const assetPath = resolveGameAssetPath(reference, currentPath);
    const mappedUrl = assetPath && assetUrls.get(assetPath);
    if (!mappedUrl) return null;
    const suffixIndex = reference.search(/[?#]/);
    return suffixIndex < 0 ? mappedUrl : `${mappedUrl}${reference.slice(suffixIndex)}`;
  };

  let rewritten = source.replace(
    /(\bimport\s*\(\s*)(["'])(\.\.?\/[^"']+)(\2\s*\))/g,
    (match, prefix, quote, reference, suffix) => {
      const mapped = mapReference(reference);
      return mapped ? `${prefix}${quote}${mapped}${suffix}` : match;
    }
  );
  rewritten = rewritten.replace(
    /(\b(?:import|export)\s+(?:[^"'`;]*?\s+from\s*)?)(["'])(\.\.?\/[^"']+)(\2)/g,
    (match, prefix, quote, reference, suffix) => {
      const mapped = mapReference(reference);
      return mapped ? `${prefix}${quote}${mapped}${suffix}` : match;
    }
  );
  const moduleUrl = `https://gamesphere-local.invalid/${currentPath
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  const encodedModuleUrl = JSON.stringify(moduleUrl);
  return rewritten
    .replace(/\bimport\.meta\.url\b/g, encodedModuleUrl)
    .replace(/\bdocument\.currentScript\.src\b/g, encodedModuleUrl);
}
