import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the manager's Supabase session cookie and sends signed-out visitors of manager
 * screens to sign in. Authorization itself happens again on the server, next to the data.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items) => {
        for (const { name, value } of items) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of items) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && request.nextUrl.pathname !== "/ulaz") {
    const login = request.nextUrl.clone();
    login.pathname = "/ulaz";
    login.search = "";
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  matcher: [
    "/",
    "/pregled/:path*",
    "/kolo/:path*",
    "/tabela/:path*",
    "/termini/:path*",
    "/lige/:path*",
    "/ekipe/:path*",
    "/igraci/:path*",
    "/metrike/:path*",
    "/podesavanja/:path*",
    "/postavka/:path*",
    "/ulaz",
  ],
};
