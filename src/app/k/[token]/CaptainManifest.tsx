"use client";

import { useParams } from "next/navigation";
import { useEffect } from "react";

/**
 * Puts the personal link's manifest in <head>. Metadata that depends on the token streams into
 * <body> on these dynamic pages, and Chrome reads a manifest link only from <head>.
 */
export function CaptainManifest() {
  const { token } = useParams<{ token: string }>();
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = `/k/${token}/manifest.webmanifest`;
    document.head.append(link);
    return () => link.remove();
  }, [token]);
  return null;
}
