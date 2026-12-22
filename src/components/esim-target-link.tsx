import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { EsimHomeTarget } from "@/lib/esim-home-summary";

/** One link for every place an eSIM summary can lead (finder, list, detail, order, checkout). */
export function EsimTargetLink({
  target,
  children,
  className,
  ariaLabel,
  onClick,
}: {
  target: EsimHomeTarget;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
  onClick?: () => void;
}) {
  const props = { className, "aria-label": ariaLabel, onClick };
  switch (target.kind) {
    case "finder":
      return (
        <Link to="/my-esim" search={{ tab: "beli" }} {...props}>
          {children}
        </Link>
      );
    case "list":
      return (
        <Link to="/my-esim" {...props}>
          {children}
        </Link>
      );
    case "detail":
      return (
        <Link to="/my-esim/$id" params={{ id: target.id }} {...props}>
          {children}
        </Link>
      );
    case "order":
      return (
        <Link to="/order/$id" params={{ id: target.id }} {...props}>
          {children}
        </Link>
      );
    case "checkout":
      return (
        <Link to="/checkout/$id" params={{ id: target.id }} {...props}>
          {children}
        </Link>
      );
  }
}
