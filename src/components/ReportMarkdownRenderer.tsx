"use client";

import React, { useCallback } from "react";

interface ReportMarkdownRendererProps {
  html: string;
  onOpenReference: (refNumber: number) => void;
  onHintInteract?: () => void;
}

/**
 * Zero-parser editorial renderer: mounts server-compiled semantic HTML in a single
 * React fiber and uses event delegation for all inline citation buttons.
 */
export const ReportMarkdownRenderer = React.memo(function ReportMarkdownRenderer({
  html,
  onOpenReference,
  onHintInteract,
}: ReportMarkdownRendererProps) {
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest<HTMLButtonElement>("button[data-ref]");
      if (!btn) return;
      const num = Number(btn.dataset.ref);
      if (Number.isFinite(num) && num > 0) {
        onOpenReference(num);
      }
    },
    [onOpenReference]
  );

  const handlePointerOver = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!onHintInteract) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("button[data-ref]")) {
        onHintInteract();
      }
    },
    [onHintInteract]
  );

  return (
    <div
      className="report-prose"
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
