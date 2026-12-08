"use client";

import { useState, type ReactNode } from "react";
import { ScenarioLabModal, type LabCopy } from "./ScenarioLabModal";

/**
 * On a lab page only with `?view=modal`: opens the modal over the page so the
 * modal version can be reviewed before anything links to it.
 */
export function ModalPreview({ copy, children }: { copy: LabCopy; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <ScenarioLabModal
      copy={copy}
      onClose={() => {
        setOpen(false);
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }}
    >
      {children}
    </ScenarioLabModal>
  );
}
