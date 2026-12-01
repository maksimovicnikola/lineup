import { type NextRequest, NextResponse } from "next/server";
import { confirmEmail } from "@/server/registration";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const target = request.nextUrl.clone();
  target.search = "";
  if (await confirmEmail({ tokenHash: params.get("token_hash"), code })) {
    target.pathname = "/postavka";
  } else {
    target.pathname = "/ulaz";
    target.searchParams.set("potvrda", code ? "potvrdjena" : "istekla");
  }
  return NextResponse.redirect(target);
}
