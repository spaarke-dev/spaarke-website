"use client";

import { useRouter } from "next/navigation";

/** "Not you? Sign out": clears the session cookie on this browser. */
export function SignOut() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="underline underline-offset-4 hover:text-black"
      onClick={async () => {
        await fetch("/api/investor/session", { method: "DELETE" }).catch(() => undefined);
        router.refresh();
      }}
    >
      Not you? Sign out
    </button>
  );
}
