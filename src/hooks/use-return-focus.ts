"use client";

import { useRef } from "react";

type AutoFocusHandlers = { onOpenAutoFocus?: (event: Event) => void; onCloseAutoFocus?: (event: Event) => void };

/**
 * Auto-focus handlers for Radix dialog content that put focus back on whatever had it when the
 * dialog opened. Radix only returns focus to a DialogTrigger, and the dialogs here are opened
 * from state (a table row, a menu item) without one, so focus would otherwise drop to <body>.
 */
export function useReturnFocus({ onOpenAutoFocus, onCloseAutoFocus }: AutoFocusHandlers): Required<AutoFocusHandlers> {
  const opener = useRef<HTMLElement | null>(null);
  return {
    // Fires just before focus moves into the dialog, so this is still the element that opened it.
    onOpenAutoFocus: (event) => {
      opener.current = document.activeElement as HTMLElement | null;
      onOpenAutoFocus?.(event);
    },
    onCloseAutoFocus: (event) => {
      onCloseAutoFocus?.(event);
      const target = opener.current;
      opener.current = null;
      if (event.defaultPrevented || !target?.isConnected || target === document.body) return;
      event.preventDefault();
      target.focus();
    },
  };
}
