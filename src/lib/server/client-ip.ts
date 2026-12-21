/** Extract the caller IP from CloudFront, reverse-proxy, or forwarded headers. */
export function clientIp(request: Request): string {
  const cf = request.headers.get("cloudfront-viewer-address")?.trim();
  if (cf) {
    // CloudFront formats this as "<ip>:<port>" (or "[ipv6]:port").
    const bracketed = cf.match(/^\[([^\]]+)\](?::\d+)?$/);
    if (bracketed?.[1]) return bracketed[1];
    const lastColon = cf.lastIndexOf(":");
    const firstColon = cf.indexOf(":");
    if (lastColon > 0 && lastColon === firstColon) return cf.slice(0, lastColon);
    return cf;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",") ?? [];
  return forwarded[forwarded.length - 1]?.trim() || "local";
}
