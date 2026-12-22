import type { ReactNode } from "react";

interface ScrollAreaProps {
  children: ReactNode;
  className?: string;
  alwaysVisible?: boolean;
}

/**
 * Scroll container with a custom thin scrollbar. The thumb stays hidden until
 * the nearest ancestor with the `group` class is hovered or focused within, so
 * overlays stay clean until the user interacts with them.
 */
export function ScrollArea({
  children,
  className = "",
  alwaysVisible = false,
}: ScrollAreaProps) {
  const scrollbar = alwaysVisible ? "scrollbar-visible" : "scrollbar-on-hover";
  return (
    <div className={`${scrollbar} overflow-y-auto overscroll-contain ${className}`}>
      {children}
    </div>
  );
}
