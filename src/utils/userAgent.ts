export function deviceFamily(userAgentString: string | null | undefined): string {
  const ua = String(userAgentString ?? "").trim();
  if (!ua) {
    return "Unknown";
  }

  const lowered = ua.toLowerCase();

  const devicePatterns: Array<[RegExp, string]> = [
    [/iphone/, "iPhone"],
    [/ipad/, "iPad"],
    [/ipod/, "iPod"],
    [/android/, "Android"],
    [/windows phone/, "Windows Phone"],
    [/blackberry/, "BlackBerry"],
    [/kindle/, "Kindle"],
  ];

  for (const [pattern, family] of devicePatterns) {
    if (pattern.test(lowered)) {
      return family;
    }
  }

  const osPatterns: Array<[RegExp, string]> = [
    [/windows nt/, "Windows"],
    [/mac os x|macintosh/, "Mac OS X"],
    [/cros/, "Chrome OS"],
    [/linux/, "Linux"],
    [/freebsd/, "FreeBSD"],
  ];

  for (const [pattern, family] of osPatterns) {
    if (pattern.test(lowered)) {
      return family;
    }
  }

  return "Unknown";
}

export function osFamily(userAgentString: string | null | undefined): string {
  const ua = String(userAgentString ?? "").trim();
  if (!ua) {
    return "Unknown";
  }
  const lowered = ua.toLowerCase();
  if (/windows phone/.test(lowered)) return "Windows Phone";
  if (/windows nt/.test(lowered)) return "Windows";
  if (/android/.test(lowered)) return "Android";
  if (/iphone|ipad|ipod/.test(lowered)) return "iOS";
  if (/mac os x|macintosh/.test(lowered)) return "Mac OS X";
  if (/cros/.test(lowered)) return "Chrome OS";
  if (/linux/.test(lowered)) return "Linux";
  return "Unknown";
}
