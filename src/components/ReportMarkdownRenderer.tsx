"use client";

import React, { useCallback } from "react";

interface ReportMarkdownRendererProps {
  html: string;
  sourceTitle?: string;
  onOpenReference: (refNumber: number) => void;
  onJumpToSection?: (sectionId: string) => void;
  onCopied?: (label: string) => void;
  onHintInteract?: () => void;
}

/**
 * Extracts clean, human-readable Arabic text from a rendered block element:
 *  - strips UI copy buttons and decorative badges
 *  - formats inline citation buttons `<button data-ref="10">10</button>` as `[10]`
 *  - normalizes whitespace so pasting into WhatsApp/X/Notes looks crisp
 */
function extractCleanBlockText(container: HTMLElement): string {
  const clone = container.cloneNode(true) as HTMLElement;

  // Remove copy buttons, action rows, and non-textual UI chrome
  clone
    .querySelectorAll(
      "button[data-copy-block], .rp-block-actions, .rp-exec-head, .rp-h2-sigil"
    )
    .forEach((el) => el.remove());

  // Replace inline citation buttons with clean `[N]` notation
  clone.querySelectorAll<HTMLElement>("button[data-ref]").forEach((btn) => {
    const num = btn.dataset.ref || btn.textContent?.trim() || "";
    const textNode = document.createTextNode(num ? ` [${num}] ` : "");
    btn.replaceWith(textNode);
  });

  const raw = (clone.innerText || clone.textContent || "")
    .replace(/\u00A0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\s+([،.:؛؟!])/g, "$1")
    .trim();

  return raw;
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }

  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Zero-parser editorial renderer: mounts server-compiled semantic HTML in a single
 * React fiber and uses event delegation for inline citation chips, smart roadmap/anchor
 * jumps, and per-paragraph / per-quote copy triggers.
 */
export const ReportMarkdownRenderer = React.memo(function ReportMarkdownRenderer({
  html,
  sourceTitle,
  onOpenReference,
  onJumpToSection,
  onCopied,
  onHintInteract,
}: ReportMarkdownRendererProps) {
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // 1. Inline document citation chip -> open Evidence Lightbox
      const refBtn = target.closest<HTMLButtonElement>("button[data-ref]");
      if (refBtn) {
        const num = Number(refBtn.dataset.ref);
        if (Number.isFinite(num) && num > 0) {
          onOpenReference(num);
        }
        return;
      }

      // 2. Smart internal anchor / Axes Roadmap card -> smooth jump + highlight
      const jumpAnchor = target.closest<HTMLAnchorElement>(
        'a[data-jump-target], a[href^="#"]'
      );
      if (jumpAnchor) {
        const targetId = (
          jumpAnchor.dataset.jumpTarget ||
          jumpAnchor.getAttribute("href")?.replace(/^#/, "") ||
          ""
        ).trim();
        if (targetId && onJumpToSection) {
          e.preventDefault();
          onJumpToSection(targetId);
          return;
        }
      }

      // 3. Copy paragraph / bullet / quote / callout / section link
      const copyBtn = target.closest<HTMLButtonElement>(
        "button[data-copy-block]"
      );
      if (copyBtn) {
        e.preventDefault();
        e.stopPropagation();

        const kind = copyBtn.dataset.copyBlock || "p";
        let payload = "";
        let toastLabel = "تم نسخ الفقرة";

        if (kind === "h2") {
          const h2 = copyBtn.closest<HTMLElement>("h2");
          const headingText = h2 ? extractCleanBlockText(h2) : "";
          const sectionUrl = h2?.id
            ? `${window.location.origin}${window.location.pathname}#${h2.id}`
            : window.location.href;
          payload = headingText
            ? `${headingText}\n${sectionUrl}`
            : sectionUrl;
          toastLabel = "تم نسخ رابط المحور";
        } else {
          const blockEl =
            kind === "quote"
              ? copyBtn.closest<HTMLElement>("blockquote.rp-quote")
              : kind === "callout"
                ? copyBtn.closest<HTMLElement>("aside.rp-callout")
                : kind === "exec"
                  ? copyBtn.closest<HTMLElement>("div.rp-exec")
                  : kind === "li"
                    ? copyBtn.closest<HTMLElement>("li")
                    : copyBtn.closest<HTMLElement>("p");

          if (blockEl) {
            const clean = extractCleanBlockText(blockEl);
            payload =
              sourceTitle && (kind === "quote" || kind === "callout")
                ? `${clean}\n— ${sourceTitle}`
                : clean;
          }

          if (kind === "quote") toastLabel = "تم نسخ الاقتباس";
          else if (kind === "callout") toastLabel = "تم نسخ الخلاصة";
          else if (kind === "exec") toastLabel = "تم نسخ الملخص";
          else if (kind === "li") toastLabel = "تم نسخ النقطة";
        }

        if (!payload) return;

        void copyTextSafe(payload).then((ok) => {
          if (!ok) return;
          copyBtn.classList.add("is-copied");
          const lbl = copyBtn.querySelector<HTMLElement>(".rp-copy-lbl");
          if (lbl) lbl.textContent = "تم النسخ";
          onCopied?.(toastLabel);

          window.setTimeout(() => {
            copyBtn.classList.remove("is-copied");
            if (lbl) lbl.textContent = "نسخ";
          }, 1800);
        });
      }
    },
    [onOpenReference, onJumpToSection, onCopied, sourceTitle]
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
