/**
 * Placement for an anchored popover that must stay readable on every viewport.
 *
 * The Admin date picker used to hang from `right-0`, so opening it from a trigger near the
 * left edge pushed almost the whole panel off-screen. This keeps the panel inside the
 * viewport and lets it grow downwards only as far as the remaining screen height.
 */

/** 22rem, matching the widest the date picker should get on desktop. */
export const POPOVER_MAX_WIDTH = 352;
export const POPOVER_EDGE = 8;

export type PopoverPlacement = {
  /** Viewport x of the panel's left edge. */
  left: number;
  width: number;
  /** Space left below the trigger, so the panel scrolls instead of leaving the screen. */
  maxHeight: number;
};

export function placePopover({
  anchorLeft,
  anchorBottom,
  viewportWidth,
  viewportHeight,
  preferredWidth = POPOVER_MAX_WIDTH,
  edge = POPOVER_EDGE,
}: {
  anchorLeft: number;
  anchorBottom: number;
  viewportWidth: number;
  viewportHeight: number;
  preferredWidth?: number;
  edge?: number;
}): PopoverPlacement {
  const width = Math.max(0, Math.min(preferredWidth, viewportWidth - edge * 2));
  const maxLeft = Math.max(edge, viewportWidth - width - edge);
  return {
    left: Math.min(Math.max(edge, anchorLeft), maxLeft),
    width,
    maxHeight: Math.max(220, viewportHeight - anchorBottom - edge * 2),
  };
}
