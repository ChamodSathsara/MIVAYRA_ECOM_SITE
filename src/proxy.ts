import { NextResponse, type NextRequest } from "next/server";

/** English pages have no prefix and Sinhala pages live under /si. Internally both are served by app/(store)/[locale]. */
export function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const { pathname } = url;
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 301);
  }
  if (pathname === "/si" || pathname.startsWith("/si/")) return NextResponse.next();
  url.pathname = `/en${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}
export const config = { matcher: ["/((?!api|admin|_next|.*\\.[a-zA-Z0-9]+$).*)"] };
