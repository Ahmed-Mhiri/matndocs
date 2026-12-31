import { fromMarkdown } from "mdast-util-from-markdown";
import { gfm } from "micromark-extension-gfm";
import { gfmFromMarkdown } from "mdast-util-gfm";
import type { EnrichedReference } from "./types";

interface MdastNode {
  type: string;
  value?: string;
  depth?: number;
  ordered?: boolean | null;
  start?: number | null;
  url?: string;
  title?: string | null;
  alt?: string | null;
  lang?: string | null;
  align?: Array<"left" | "right" | "center" | null> | null;
  checked?: boolean | null;
  children?: MdastNode[];
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (
    trimmed.startsWith("#") ||
    trimmed.startsWith("/") ||
    /^https?:\/\//i.test(trimmed) ||
    /^mailto:/i.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

function extractPlainText(node: MdastNode): string {
  if (typeof node.value === "string") return node.value;
  if (Array.isArray(node.children)) {
    return node.children.map(extractPlainText).join("");
  }
  return "";
}

function renderCitationButton(
  refNum: number,
  refMap: Map<number, EnrichedReference>
): string {
  const refItem = refMap.get(refNum);
  const cls = refItem?.exists ? "cite-btn cite-ok" : "cite-btn cite-missing";
  const titleAttr = refItem
    ? ` title="${escapeHtml(refItem.bookTitle)}"`
    : "";
  return `<button type="button" class="${cls}" data-ref="${refNum}"${titleAttr}>${refNum}</button>`;
}

function enhanceTextWithCitations(
  rawText: string,
  refMap: Map<number, EnrichedReference>
): string {
  if (!rawText.includes("[")) return escapeHtml(rawText);
  const parts = rawText.split(/(\[\d+\])/g);
  if (parts.length === 1) return escapeHtml(rawText);

  let out = "";
  for (const part of parts) {
    if (part.length >= 3 && part[0] === "[" && part[part.length - 1] === "]") {
      const inner = part.slice(1, -1);
      if (/^\d+$/.test(inner)) {
        const num = parseInt(inner, 10);
        if (refMap.has(num)) {
          out += renderCitationButton(num, refMap);
          continue;
        }
      }
    }
    out += escapeHtml(part);
  }
  return out;
}

interface RenderContext {
  refMap: Map<number, EnrichedReference>;
  h2Counter: number;
  allowCitations: boolean;
}

function renderChildren(nodes: MdastNode[] | undefined, ctx: RenderContext): string {
  if (!nodes || nodes.length === 0) return "";
  let out = "";
  for (const child of nodes) {
    out += renderNode(child, ctx);
  }
  return out;
}

function renderNode(node: MdastNode, ctx: RenderContext): string {
  switch (node.type) {
    case "root": {
      const children = node.children || [];
      // Partition long reports at H2 boundaries so mobile browsers can skip
      // layout & Arabic text shaping for offscreen sections via content-visibility: auto.
      const groups: MdastNode[][] = [[]];
      for (const child of children) {
        if (child.type === "heading" && child.depth === 2 && groups[groups.length - 1].length > 0) {
          groups.push([child]);
        } else {
          groups[groups.length - 1].push(child);
        }
      }

      let html = "";
      for (let i = 0; i < groups.length; i++) {
        const chunkHtml = renderChildren(groups[i], ctx);
        if (!chunkHtml) continue;
        // Keep intro + first axis eager for instant LCP; defer offscreen sections
        if (i >= 2) {
          html += `<section class="rp-section">${chunkHtml}</section>`;
        } else {
          html += chunkHtml;
        }
      }
      return html;
    }

    case "text": {
      const val = node.value || "";
      return ctx.allowCitations
        ? enhanceTextWithCitations(val, ctx.refMap)
        : escapeHtml(val);
    }

    case "paragraph":
      return `<p>${renderChildren(node.children, {
        ...ctx,
        allowCitations: true,
      })}</p>`;

    case "heading": {
      const depth = node.depth || 2;
      if (depth === 2) {
        ctx.h2Counter += 1;
        const id = `axis-${ctx.h2Counter}`;
        const rawText = extractPlainText(node).replace(/^[§◈❖]+\s*/u, "");
        return `<h2 id="${id}" data-toc-heading="true" class="rp-h2"><span class="rp-h2-sigil" aria-hidden="true">§</span><span>${escapeHtml(
          rawText
        )}</span></h2>`;
      }
      if (depth === 3) {
        const rawText = extractPlainText(node).replace(/^[◈❖§]+\s*/u, "");
        return `<h3 class="rp-h3"><span class="rp-h3-sigil" aria-hidden="true">◈</span><span>${escapeHtml(
          rawText
        )}</span></h3>`;
      }
      const tag = `h${Math.min(6, Math.max(1, depth))}`;
      return `<${tag} class="rp-h4">${renderChildren(node.children, {
        ...ctx,
        allowCitations: false,
      })}</${tag}>`;
    }

    case "strong":
      return `<strong>${renderChildren(node.children, ctx)}</strong>`;

    case "emphasis":
      return `<em>${renderChildren(node.children, ctx)}</em>`;

    case "delete":
      return `<del>${renderChildren(node.children, ctx)}</del>`;

    case "break":
      return "<br/>";

    case "thematicBreak":
      return "<hr/>";

    case "inlineCode": {
      const text = (node.value || "").trim();
      const citationMatch = text.match(/^\[(\d+)\]$/);
      if (citationMatch) {
        const num = parseInt(citationMatch[1], 10);
        return renderCitationButton(num, ctx.refMap);
      }
      return `<code class="rp-code">${escapeHtml(node.value || "")}</code>`;
    }

    case "code": {
      const langClass = node.lang
        ? ` class="language-${escapeHtml(node.lang)}"`
        : "";
      return `<pre class="rp-pre"><code${langClass}>${escapeHtml(
        node.value || ""
      )}</code></pre>`;
    }

    case "blockquote": {
      const plain = extractPlainText(node).trim();
      const innerHtml = renderChildren(node.children, ctx);

      const isExecutive =
        plain.includes("الملخص التنفيذي") ||
        plain.includes("خارطة التقرير") ||
        plain.includes("المنهجية وميزان التوثيق");

      if (isExecutive) {
        return `<div class="rp-exec"><div class="rp-exec-head"><span class="rp-exec-diamond" aria-hidden="true"></span><span>مفتاح القراءة وخارطة الدراسة</span></div><div class="rp-exec-body">${innerHtml}</div></div>`;
      }

      const isAnalyticalCallout =
        plain.startsWith("▪") ||
        plain.includes("تنبيه منهجي") ||
        plain.includes("لماذا تهمّنا") ||
        plain.includes("الخلاصة") ||
        plain.includes("التمرين العقلي") ||
        plain.includes("رابط الانتقال");

      if (isAnalyticalCallout) {
        return `<aside class="rp-callout"><div class="rp-callout-body">${innerHtml}</div></aside>`;
      }

      return `<blockquote class="rp-quote"><div class="rp-quote-body">${innerHtml}</div></blockquote>`;
    }

    case "list": {
      const tag = node.ordered ? "ol" : "ul";
      const startAttr =
        node.ordered && node.start && node.start !== 1
          ? ` start="${node.start}"`
          : "";
      return `<${tag}${startAttr}>${renderChildren(node.children, ctx)}</${tag}>`;
    }

    case "listItem":
      return `<li>${renderChildren(node.children, {
        ...ctx,
        allowCitations: true,
      })}</li>`;

    case "table": {
      const rows = node.children || [];
      if (rows.length === 0) return "";
      const [headRow, ...bodyRows] = rows;
      const headCells = (headRow.children || [])
        .map(
          (cell) =>
            `<th>${renderChildren(cell.children, {
              ...ctx,
              allowCitations: true,
            })}</th>`
        )
        .join("");

      const bodyHtml = bodyRows
        .map((row) => {
          const cells = (row.children || [])
            .map(
              (cell) =>
                `<td>${renderChildren(cell.children, {
                  ...ctx,
                  allowCitations: true,
                })}</td>`
            )
            .join("");
          return `<tr>${cells}</tr>`;
        })
        .join("");

      return `<div class="rp-table-wrap"><div class="rp-table-hint">اسحب الجدول أفقياً لعرض كامل الأعمدة</div><div class="rp-table-scroll"><table class="rp-table"><thead><tr>${headCells}</tr></thead><tbody>${bodyHtml}</tbody></table></div></div>`;
    }

    case "link": {
      const safeHref = sanitizeUrl(node.url);
      const inner = renderChildren(node.children, ctx);
      if (!safeHref) return inner;
      const isExternal = /^https?:\/\//i.test(safeHref);
      const extra = isExternal
        ? ' target="_blank" rel="noopener noreferrer"'
        : "";
      const titleAttr = node.title
        ? ` title="${escapeHtml(node.title)}"`
        : "";
      return `<a href="${escapeHtml(safeHref)}" class="rp-link"${titleAttr}${extra}>${inner}</a>`;
    }

    case "image": {
      const safeSrc = sanitizeUrl(node.url);
      if (!safeSrc) return "";
      return `<img src="${escapeHtml(safeSrc)}" alt="${escapeHtml(
        node.alt || ""
      )}" loading="lazy" decoding="async" class="rp-img"/>`;
    }

    case "html":
      // Escape raw HTML in markdown for security (same default behavior as react-markdown)
      return escapeHtml(node.value || "");

    default:
      return renderChildren(node.children, ctx);
  }
}

/**
 * Compiles report Markdown into ultra-compact, XSS-safe semantic HTML on the server.
 * Replaces client-side ReactMarkdown + remark-gfm completely (0 KB markdown JS in browser,
 * ~4x smaller HTML payload, and 1 single delegated click listener instead of 200+ button fibers).
 */
export function renderReportMarkdownToHtml(
  markdown: string,
  references: EnrichedReference[]
): string {
  const tree = fromMarkdown(markdown, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  }) as unknown as MdastNode;

  const refMap = new Map<number, EnrichedReference>();
  for (const r of references) {
    refMap.set(r.refNumber, r);
  }

  return renderNode(tree, {
    refMap,
    h2Counter: 0,
    allowCitations: true,
  });
}
