"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";

type TripItemDialogProps = {
  children: ReactNode;
  locked: boolean;
  onDismiss: () => void;
  fallbackFocus: RefObject<HTMLButtonElement | null>;
};

export default function TripItemDialog({ children, locked, onDismiss, fallbackFocus }: TripItemDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-dialog-focus]")?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      // The row may have moved to another date or been removed while the dialog was open.
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
      else fallbackFocus.current?.focus({ preventScroll: true });
    };
  }, [fallbackFocus]);

  return <dialog ref={dialogRef} className="trip-item-dialog" aria-labelledby="item-dialog-title"
    onCancel={event => {
      event.preventDefault();
      if (!locked) onDismiss();
    }}
    onClick={event => {
      if (!locked && event.target === event.currentTarget) onDismiss();
    }}>
    {children}
  </dialog>;
}
