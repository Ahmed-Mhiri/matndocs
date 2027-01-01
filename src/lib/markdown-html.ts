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

interface HeadingMeta {
  id: string;
  index: number; // 1-based
  rawText: string;
  normalized: string;
  tokens: Set<string>;
}

const ARABIC_ORDINALS: Array<[string, number]> = [
  ["الأول", 1],
  ["الاول", 1],
  ["الأولى", 1],
  ["الاولى", 1],
  ["الثاني", 2],
  ["الثانية", 2],
  ["الثالث", 3],
  ["الثالثة", 3],
  ["الرابع", 4],
  ["الرابعة", 4],
  ["الخامس", 5],
  ["الخامسة", 5],
  ["السادس", 6],
  ["السادسة", 6],
  ["السابع", 7],
  ["السابعة", 7],
  ["الثامن", 8],
  ["الثامنة", 8],
  ["التاسع", 9],
  ["التاسعة", 9],
  ["العاشر", 10],
  ["العاشرة", 10],
];

const ARABIC_INDIC_NUMERALS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

function toArabicDigits(n: number): string {
  return String(n).replace(/\d/g, (d) => ARABIC_INDIC_NUMERALS[Number(d)] ?? d);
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

/** Normalize Arabic & Latin text for fuzzy anchor / heading matching */
function normalizeForMatch(input: string): string {
  let s = input;
  try {
    s = decodeURIComponent(s);
  } catch {
    // keep raw if malformed percent-encoding
  }
  return s
    .toLowerCase()
    // Remove Arabic diacritics (tashkeel) and tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    // Normalize Alef / Teh Marbuta / Alef Maksura
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    // Replace punctuation & hyphens with spaces
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractOrdinalFromText(text: string): number | null {
  const norm = normalizeForMatch(text);
  for (const [word, num] of ARABIC_ORDINALS) {
    if (norm.includes(normalizeForMatch(word))) {
      return num;
    }
  }
  const digitMatch = norm.match(/(?:المحور|محور|axis|section)\s*(\d+)/);
  if (digitMatch) {
    const n = parseInt(digitMatch[1], 10);
    if (n > 0) return n;
  }
  return null;
}

function collectHeadings(root: MdastNode): HeadingMeta[] {
  const headings: HeadingMeta[] = [];
  let h2Counter = 0;

  const walk = (node: MdastNode) => {
    if (node.type === "heading" && node.depth === 2) {
      h2Counter += 1;
      const rawText = extractPlainText(node)
        .replace(/^[§◈❖▪▸]+\s*/u, "")
        .trim();
      const normalized = normalizeForMatch(rawText);
      const tokens = new Set(
        normalized.split(" ").filter((t) => t.length >= 2)
      );
      headings.push({
        id: `axis-${h2Counter}`,
        index: h2Counter,
        rawText,
        normalized,
        tokens,
      });
      return;
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) walk(child);
    }
  };

  walk(root);
  return headings;
}

/**
 * Smartly resolves ANY internal `#...` markdown anchor (including GitHub-style
 * percent-encoded Arabic slugs) to the actual rendered DOM id (`axis-1`..`axis-N`
 * or `evidence-gallery`).
 */
function resolveInternalAnchor(
  rawHref: string,
  linkText: string,
  headings: HeadingMeta[]
): string {
  const hashBody = rawHref.replace(/^#/, "").trim();
  const decodedNorm = normalizeForMatch(hashBody);
  const textNorm = normalizeForMatch(linkText);
  const combined = `${textNorm} ${decodedNorm}`.trim();

  // 1. Direct canonical IDs
  if (/^axis-\d+$/.test(hashBody) || hashBody === "evidence-gallery") {
    return hashBody;
  }

  // 2. References / Evidence gallery links (stripped from body & rendered as #evidence-gallery)
  if (
    /(ثبت الوثائق|ثبت المصادر|الوثائق والمصادر|المصادر المصوره|المصادر الاوليه|evidence gallery|references)/.test(
      combined
    )
  ) {
    return "evidence-gallery";
  }

  if (headings.length === 0) return hashBody;

  // 3. Exact or substring match against normalized H2 heading text
  for (const h of headings) {
    if (
      decodedNorm &&
      (h.normalized === decodedNorm ||
        h.normalized.includes(decodedNorm) ||
        decodedNorm.includes(h.normalized))
    ) {
      return h.id;
    }
  }

  // 4. Arabic ordinal match ("المحور الأول" -> matching H2 with الأول, or 1-based axis)
  const linkOrdinal =
    extractOrdinalFromText(linkText) ?? extractOrdinalFromText(hashBody);
  if (linkOrdinal !== null) {
    const byHeadingOrdinal = headings.find(
      (h) => extractOrdinalFromText(h.rawText) === linkOrdinal
    );
    if (byHeadingOrdinal) return byHeadingOrdinal.id;
    if (linkOrdinal >= 1 && linkOrdinal <= headings.length) {
      return headings[linkOrdinal - 1].id;
    }
  }

  // 5. Best token overlap match between decoded anchor + link text and H2 headings
  const queryTokens = new Set(
    combined.split(" ").filter((t) => t.length >= 2 && t !== "المحور")
  );
  let bestId = hashBody;
  let bestScore = 0;

  for (const h of headings) {
    let score = 0;
    for (const tok of queryTokens) {
      if (h.tokens.has(tok)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = h.id;
    }
  }

  return bestScore >= 2 ? bestId : hashBody;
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

function renderCopyButton(kind: "p" | "li" | "quote" | "callout" | "exec" | "h2"): string {
  const labelMap: Record<typeof kind, string> = {
    p: "نسخ الفقرة",
    li: "نسخ النقطة",
    quote: "نسخ الاقتباس",
    callout: "نسخ الخلاصة",
    exec: "نسخ الملخص",
    h2: "نسخ رابط المحور",
  };
  const label = labelMap[kind];
  if (kind === "quote" || kind === "callout" || kind === "exec") {
    return `<button type="button" class="rp-copy-chip" data-copy-block="${kind}" aria-label="${label}" title="${label}"><span class="rp-copy-ico" aria-hidden="true"></span><span class="rp-copy-lbl">نسخ</span></button>`;
  }
  return `<button type="button" class="rp-copy-btn" data-copy-block="${kind}" aria-label="${label}" title="${label}"></button>`;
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
  headings: HeadingMeta[];
  h2Counter: number;
  allowCitations: boolean;
  insideBlockquote: boolean;
  insideExecutive: boolean;
  insideLink: boolean;
  insideListItem: boolean;
  insideTable: boolean;
}

function enhanceExecutiveAxesMentions(
  htmlFragment: string,
  headings: HeadingMeta[]
): string {
  if (headings.length === 0) return htmlFragment;
  // Convert plain mentions like "المحور الأول" .. "المحور العاشر" inside executive summaries into jump links
  const pattern =
    /(المحور\s+(?:الأول|الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر))/g;
  return htmlFragment.replace(pattern, (match) => {
    const targetId = resolveInternalAnchor("", match, headings);
    if (!targetId || !/^axis-\d+$/.test(targetId)) return match;
    return `<a href="#${targetId}" data-jump-target="${targetId}" class="rp-link rp-axis-pill">${match}</a>`;
  });
}

function renderChildren(nodes: MdastNode[] | undefined, ctx: RenderContext): string {
  if (!nodes || nodes.length === 0) return "";
  let out = "";
  for (const child of nodes) {
    out += renderNode(child, ctx);
  }
  return out;
}

/** Find the first internal `#` link inside a listItem (used for interactive خارطة المحاور cards) */
function findFirstHashLink(node: MdastNode): { url: string; text: string } | null {
  if (node.type === "link" && typeof node.url === "string" && node.url.trim().startsWith("#")) {
    return { url: node.url.trim(), text: extractPlainText(node).trim() };
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      const found = findFirstHashLink(child);
      if (found) return found;
    }
  }
  return null;
}

function isAxesRoadmapHeading(node: MdastNode): boolean {
  if (node.type !== "heading" || (node.depth !== 2 && node.depth !== 3)) return false;
  const plain = extractPlainText(node);
  return /(خارطة المحاور|خريطة المحاور|فهرس المحاور|خارطة الدراسة|خارطة التقرير)/.test(
    plain
  );
}

/**
 * Renders `### 🧭 خارطة المحاور` + its bullet list into a smart, touch-friendly
 * interactive Axes Roadmap card grid where every card jumps smoothly to its exact
 * محور (`#axis-N`) or to `#evidence-gallery`.
 */
function renderAxesRoadmap(
  headingNode: MdastNode,
  listNode: MdastNode,
  ctx: RenderContext
): string {
  const titleText = extractPlainText(headingNode)
    .replace(/^[🧭§◈❖]+\s*/u, "")
    .trim();
  const items = listNode.children || [];

  const cardsHtml = items
    .map((li, idx) => {
      const fullText = extractPlainText(li).replace(/\s+/g, " ").trim();
      const linkInfo = findFirstHashLink(li);
      const targetId = linkInfo
        ? resolveInternalAnchor(linkInfo.url, fullText, ctx.headings)
        : resolveInternalAnchor("", fullText, ctx.headings);

      const isDocs = targetId === "evidence-gallery";
      let label = linkInfo ? linkInfo.text.replace(/[:：]\s*$/, "").trim() : "";
      let desc = "";

      if (linkInfo) {
        const afterLink = fullText
          .replace(linkInfo.text, "")
          .replace(/^[\s:：—–-]+/, "")
          .trim();
        desc = afterLink;
      } else {
        const splitIdx = fullText.search(/[:：—–]/);
        if (splitIdx > 0) {
          label = fullText.slice(0, splitIdx).trim();
          desc = fullText.slice(splitIdx + 1).replace(/^[\s—–-]+/, "").trim();
        } else {
          label = fullText;
        }
      }

      const badge = isDocs ? "📚" : toArabicDigits(idx + 1);
      const itemClass = isDocs
        ? "rp-roadmap-item rp-roadmap-docs"
        : "rp-roadmap-item";

      return `<a href="#${escapeHtml(targetId)}" data-jump-target="${escapeHtml(
        targetId
      )}" class="${itemClass}"><span class="rp-roadmap-num" aria-hidden="true">${badge}</span><span class="rp-roadmap-text"><span class="rp-roadmap-title">${escapeHtml(
        label
      )}</span>${
        desc
          ? `<span class="rp-roadmap-desc">${escapeHtml(desc)}</span>`
          : ""
      }</span><span class="rp-roadmap-arrow" aria-hidden="true">←</span></a>`;
    })
    .join("");

  return `<nav class="rp-roadmap" aria-label="${escapeHtml(
    titleText
  )}"><div class="rp-roadmap-head"><span class="rp-roadmap-compass" aria-hidden="true">🧭</span><div><div class="rp-roadmap-heading">${escapeHtml(
    titleText
  )}</div><div class="rp-roadmap-sub">اضغط أي محور للانتقال إليه مباشرةً</div></div></div><div class="rp-roadmap-grid">${cardsHtml}</div></nav>`;
}

function renderSequence(nodes: MdastNode[], ctx: RenderContext): string {
  let out = "";
  for (let i = 0; i < nodes.length; i++) {
    const cur = nodes[i];
    const next = nodes[i + 1];
    // Upgrade `### 🧭 خارطة المحاور` + list into interactive Roadmap Cards
    if (isAxesRoadmapHeading(cur) && next && next.type === "list") {
      out += renderAxesRoadmap(cur, next, ctx);
      i += 1;
      continue;
    }
    out += renderNode(cur, ctx);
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
        if (
          child.type === "heading" &&
          child.depth === 2 &&
          groups[groups.length - 1].length > 0
        ) {
          groups.push([child]);
        } else {
          groups[groups.length - 1].push(child);
        }
      }

      let html = "";
      for (let i = 0; i < groups.length; i++) {
        const chunkHtml = renderSequence(groups[i], ctx);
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
      let out = ctx.allowCitations
        ? enhanceTextWithCitations(val, ctx.refMap)
        : escapeHtml(val);
      if (ctx.insideExecutive && !ctx.insideLink) {
        out = enhanceExecutiveAxesMentions(out, ctx.headings);
      }
      return out;
    }

    case "paragraph": {
      const inner = renderChildren(node.children, {
        ...ctx,
        allowCitations: true,
      });
      const plainLen = extractPlainText(node).trim().length;
      const shouldAddCopy =
        !ctx.insideBlockquote &&
        !ctx.insideListItem &&
        !ctx.insideTable &&
        plainLen >= 24;
      return `<p class="rp-p-copyable">${inner}${
        shouldAddCopy ? renderCopyButton("p") : ""
      }</p>`;
    }

    case "heading": {
      const depth = node.depth || 2;
      if (depth === 2) {
        ctx.h2Counter += 1;
        const id = `axis-${ctx.h2Counter}`;
        const rawText = extractPlainText(node).replace(/^[§◈❖]+\s*/u, "");
        return `<h2 id="${id}" data-toc-heading="true" class="rp-h2"><span class="rp-h2-sigil" aria-hidden="true">§</span><span class="rp-h2-label">${escapeHtml(
          rawText
        )}</span>${renderCopyButton("h2")}</h2>`;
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

      const isExecutive =
        plain.includes("الملخص التنفيذي") ||
        plain.includes("خارطة التقرير") ||
        plain.includes("المنهجية وميزان التوثيق");

      const innerHtml = renderChildren(node.children, {
        ...ctx,
        insideBlockquote: true,
        insideExecutive: isExecutive,
      });

      if (isExecutive) {
        return `<div class="rp-exec"><div class="rp-exec-head"><div class="rp-exec-head-title"><span class="rp-exec-diamond" aria-hidden="true"></span><span>مفتاح القراءة وخارطة الدراسة</span></div>${renderCopyButton(
          "exec"
        )}</div><div class="rp-exec-body">${innerHtml}</div></div>`;
      }

      const isAnalyticalCallout =
        plain.startsWith("▪") ||
        plain.startsWith("📌") ||
        plain.includes("تنبيه منهجي") ||
        plain.includes("لماذا تهمّنا") ||
        plain.includes("الخلاصة") ||
        plain.includes("خلاصة المحور") ||
        plain.includes("التمرين العقلي") ||
        plain.includes("رابط الانتقال");

      if (isAnalyticalCallout) {
        return `<aside class="rp-callout"><div class="rp-callout-body">${innerHtml}</div><div class="rp-block-actions">${renderCopyButton(
          "callout"
        )}</div></aside>`;
      }

      return `<blockquote class="rp-quote"><div class="rp-quote-body">${innerHtml}</div><div class="rp-block-actions">${renderCopyButton(
        "quote"
      )}</div></blockquote>`;
    }

    case "list": {
      const tag = node.ordered ? "ol" : "ul";
      const startAttr =
        node.ordered && node.start && node.start !== 1
          ? ` start="${node.start}"`
          : "";
      return `<${tag}${startAttr}>${renderChildren(node.children, ctx)}</${tag}>`;
    }

    case "listItem": {
      const inner = renderChildren(node.children, {
        ...ctx,
        allowCitations: true,
        insideListItem: true,
      });
      const plainLen = extractPlainText(node).trim().length;
      const hasNestedBlock = (node.children || []).some(
        (c) => c.type === "list" || c.type === "blockquote"
      );
      const shouldCopyLi =
        !ctx.insideBlockquote && !hasNestedBlock && plainLen >= 34;

      if (shouldCopyLi && inner.endsWith("</p>")) {
        // Inject inline copy button right before closing </p> so it flows naturally at the end of the text!
        const injected = `${inner.slice(0, -4)}${renderCopyButton("li")}</p>`;
        return `<li class="rp-li-copyable">${injected}</li>`;
      }
      return `<li class="rp-li-copyable">${inner}${
        shouldCopyLi ? renderCopyButton("li") : ""
      }</li>`;
    }

    case "table": {
      const rows = node.children || [];
      if (rows.length === 0) return "";
      const [headRow, ...bodyRows] = rows;
      const tableCtx: RenderContext = {
        ...ctx,
        allowCitations: true,
        insideTable: true,
      };
      const headCells = (headRow.children || [])
        .map((cell) => `<th>${renderChildren(cell.children, tableCtx)}</th>`)
        .join("");

      const bodyHtml = bodyRows
        .map((row) => {
          const cells = (row.children || [])
            .map((cell) => `<td>${renderChildren(cell.children, tableCtx)}</td>`)
            .join("");
          return `<tr>${cells}</tr>`;
        })
        .join("");

      return `<div class="rp-table-wrap"><div class="rp-table-hint">اسحب الجدول أفقياً لعرض كامل الأعمدة ⟵</div><div class="rp-table-scroll"><table class="rp-table"><thead><tr>${headCells}</tr></thead><tbody>${bodyHtml}</tbody></table></div></div>`;
    }

    case "link": {
      const safeHref = sanitizeUrl(node.url);
      const inner = renderChildren(node.children, { ...ctx, insideLink: true });
      if (!safeHref) return inner;
      if (safeHref.startsWith("#")) {
        const resolvedId = resolveInternalAnchor(
          safeHref,
          extractPlainText(node),
          ctx.headings
        );
        return `<a href="#${escapeHtml(
          resolvedId
        )}" data-jump-target="${escapeHtml(resolvedId)}" class="rp-link">${inner}</a>`;
      }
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
      return escapeHtml(node.value || "");

    default:
      return renderChildren(node.children, ctx);
  }
}

/**
 * Compiles report Markdown into ultra-compact, XSS-safe semantic HTML on the server.
 * Smartly resolves all internal Arabic `#` anchors, upgrades `خارطة المحاور` into
 * interactive jump cards, and embeds lightweight delegated copy triggers.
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

  const headings = collectHeadings(tree);

  return renderNode(tree, {
    refMap,
    headings,
    h2Counter: 0,
    allowCitations: true,
    insideBlockquote: false,
    insideExecutive: false,
    insideLink: false,
    insideListItem: false,
    insideTable: false,
  });
}
