/**
 * Manual CJS mock for normalize-url (ESM-only package).
 * Implements the subset of options used by src/lib/deduplicate.ts.
 */
function normalizeUrl(urlString, options = {}) {
  let url;
  try {
    url = new URL(urlString);
  } catch {
    return urlString;
  }

  // stripHash / stripTextFragment
  if (options.stripHash || options.stripTextFragment) {
    url.hash = "";
  }

  // stripWWW
  if (options.stripWWW && url.hostname.startsWith("www.")) {
    url.hostname = url.hostname.slice(4);
  }

  // sortQueryParameters
  if (options.sortQueryParameters) {
    const params = [...url.searchParams.entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    );
    url.search = "";
    for (const [k, v] of params) {
      url.searchParams.append(k, v);
    }
  }

  // removeTrailingSlash
  let result = url.toString();
  if (options.removeTrailingSlash && result.endsWith("/") && url.pathname !== "/") {
    result = result.slice(0, -1);
  }

  return result;
}

module.exports = normalizeUrl;
module.exports.default = normalizeUrl;
