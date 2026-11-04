import { useMediaQuery } from "@/lib/hooks"

const MOBILE_BREAKPOINT = 768

/** Phone widths, where the sidebar becomes a sheet. Same breakpoint as Tailwind's `md`. */
export function useIsMobile() {
  return useMediaQuery(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
}
