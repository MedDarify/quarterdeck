import { type NextRequest, NextResponse } from "next/server";

/** Without a cookie people see the front page at "/", and the sign-in page everywhere else. The server checks the cookie itself. */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const at = (path: string) => new URL(path, request.url);
  // The front page has one address, "/".
  if (pathname === "/welcome") return NextResponse.redirect(at("/"));
  if (request.cookies.has("quarterdeck")) return NextResponse.next();
  if (pathname === "/") return NextResponse.rewrite(at("/welcome"));
  const to = at("/signin");
  to.searchParams.set("next", pathname + search);
  return NextResponse.redirect(to);
}

export const config = { matcher: ["/", "/welcome", "/leads", "/pipeline", "/team", "/papers/:path*"] };
