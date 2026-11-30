import { NotFoundError } from "@/application/errors";
import { signupPage } from "@/application/players";
import { linkDeps } from "@/server/deps";
import { Logo } from "@/ui/primitives";
import { SignupForm } from "./SignupForm";

export default async function SignupPage({ params }: PageProps<"/prijava/[slug]">) {
  const { slug } = await params;
  const deps = await linkDeps();
  const page = await signupPage(deps, slug).catch((error: unknown) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!page) {
    return (
      <>
        <Logo />
        <h1 className="lu-display">Balon nije pronađen</h1>
        <p className="lu-muted">Proverite link ili QR kod sa oglasne table balona.</p>
      </>
    );
  }
  return (
    <>
      <Logo />
      <h1 className="lu-display">Igrajte kad god nekome fali igrač</h1>
      <p className="lu-muted">
        Prijavite se kao slobodan igrač u balonu {page.venueName}. Kapiteni vam se javljaju na{" "}
        {page.channelLabel}.
      </p>
      <SignupForm slug={slug} days={page.weekdays} />
    </>
  );
}
