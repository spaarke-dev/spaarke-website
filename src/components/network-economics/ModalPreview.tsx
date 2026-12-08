"use client";

import { useState } from "react";
import { NetworkEconomicsModal } from "./NetworkEconomicsModal";

/**
 * On the page only with `?view=modal`: opens the modal over the page so the
 * modal version can be reviewed before anything links to it.
 */
export function ModalPreview() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <NetworkEconomicsModal
      onClose={() => {
        setOpen(false);
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }}
    />
  );
}
