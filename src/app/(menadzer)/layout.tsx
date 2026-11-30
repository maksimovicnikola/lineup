import { Suspense } from "react";
import { venueName } from "@/application/venue";
import { requireManager } from "@/server/auth";
import { SideNav } from "@/ui/SideNav";
import { signOut } from "../ulaz/actions";

async function VenueFooter() {
  const { deps, venueId, userEmail } = await requireManager();
  return (
    <>
      <span className="lu-strong">{await venueName(deps, venueId)}</span>
      <span>Menadžer · {userEmail}</span>
      <form action={signOut}>
        <button type="submit">Odjavite se</button>
      </form>
    </>
  );
}

export default function ManagerLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="lu-manager" data-theme="light">
      <SideNav
        footer={
          <Suspense fallback={<span>Menadžer</span>}>
            <VenueFooter />
          </Suspense>
        }
      />
      <main className="lu-main">{children}</main>
    </div>
  );
}
