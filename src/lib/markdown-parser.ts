import type { ParsedReport, ReferenceItem, TocItem } from "./types";

function cleanMarkdownInline(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`(.*?)`/g, "$1")
    .replace(/\\\[/g, "[")
    .replace(/\\\]/g, "]")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(input: string): string {
  const ascii = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u0600-\u06FF\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return ascii || `figure-${Date.now()}`;
}

function parseFrontmatter(raw: string): {
  meta: Record<string, string>;
  content: string;
} {
  const meta: Record<string, string> = {};
  const normalized = raw.replace(/\r\n/g, "\n").replace(/^\uFEFF/, "");

  // Case 1: Standard YAML frontmatter ---\n...\n---
  const yamlMatch = normalized.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (yamlMatch && !yamlMatch[1].trim().startsWith("## ")) {
    const lines = yamlMatch[1].split("\n");
    let matchedAny = false;
    for (const line of lines) {
      const kv = line.match(/^\s*([a-zA-Z0-9_-]+)\s*:\s*(.+?)\s*$/);
      if (kv) {
        matchedAny = true;
        const val = kv[2].replace(/^["']|["']$/g, "").trim();
        meta[kv[1].toLowerCase()] = val;
      }
    }
    if (matchedAny) {
      return { meta, content: normalized.slice(yamlMatch[0].length) };
    }
  }

  // Case 2: Inline/collapsed frontmatter such as:
  // ---
  // ## title: "..." subtitle: "..." slug: "..." type: "..." references_count: 31
  const lines = normalized.split("\n");
  let startIndex = 0;
  while (
    startIndex < lines.length &&
    (lines[startIndex].trim() === "" || lines[startIndex].trim() === "---")
  ) {
    startIndex++;
  }

  const candidateLine = lines[startIndex] || "";
  if (
    /^#{0,3}\s*(?:title|slug|subtitle)\s*:/i.test(candidateLine) &&
    candidateLine.includes(":")
  ) {
    const cleanedLine = candidateLine.replace(/^#{1,6}\s*/, "");
    const kvRegex =
      /([a-zA-Z_][a-zA-Z0-9_-]*)\s*:\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/g;
    let m: RegExpExecArray | null;
    while ((m = kvRegex.exec(cleanedLine)) !== null) {
      const key = m[1].toLowerCase();
      const val = (m[2] ?? m[3] ?? m[4] ?? "").trim();
      meta[key] = val;
    }

    if (Object.keys(meta).length > 0) {
      let nextIdx = startIndex + 1;
      while (
        nextIdx < lines.length &&
        (lines[nextIdx].trim() === "" || lines[nextIdx].trim() === "---")
      ) {
        nextIdx++;
      }
      return { meta, content: lines.slice(nextIdx).join("\n") };
    }
  }

  return { meta, content: normalized };
}

function splitBookAndAuthor(sourceRaw: string): {
  source: string;
  bookTitle: string;
  author: string;
} {
  const source = cleanMarkdownInline(sourceRaw);
  const parts = source.split(/\s+[—–-]\s+/);
  if (parts.length >= 2) {
    return {
      source,
      bookTitle: parts[0].trim(),
      author: parts.slice(1).join(" — ").trim(),
    };
  }
  return {
    source,
    bookTitle: source,
    author: "",
  };
}

function extractReferencesAndStripTable(content: string): {
  references: ReferenceItem[];
  bodyWithoutRefTable: string;
} {
  const lines = content.split("\n");
  const references: ReferenceItem[] = [];

  // Find the heading for references table (e.g. "## 📚 ثبت الوثائق والمصادر المصوّرة" or "ثبت الوثائق والمصادر الأولية")
  let refSectionStart = -1;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (
      /^##\s+.*(ثبت الوثائق|ثبت المصادر|المصادر المصو|المصادر الأولية|الوثائق والمصادر|المراجع المصو|References)/i.test(
        trimmed
      )
    ) {
      refSectionStart = i;
      break;
    }
  }

  // Detect the references markdown table:
  // - If a references heading was found, accept the first table under it (even if it has no filename column).
  // - Otherwise fall back to a table containing image filenames or numbered [1]..[N] reference rows.
  let tableStart = -1;
  let tableEnd = -1;
  const searchFrom = refSectionStart >= 0 ? refSectionStart : 0;

  for (let i = searchFrom; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      let j = i;
      let hasImageRow = false;
      let numberedRows = 0;
      while (
        j < lines.length &&
        lines[j].trim().startsWith("|") &&
        lines[j].trim().endsWith("|")
      ) {
        if (/\.(jpe?g|png|webp|gif)\b/i.test(lines[j])) {
          hasImageRow = true;
        }
        if (j >= i + 2) {
          const firstCell = lines[j].trim().slice(1, -1).split("|")[0] || "";
          if (/\[?\d+\]?/.test(cleanMarkdownInline(firstCell))) {
            numberedRows++;
          }
        }
        j++;
      }
      if (hasImageRow || (refSectionStart >= 0 && numberedRows > 0)) {
        tableStart = i;
        tableEnd = j;
        break;
      }
      i = j;
    }
  }

  if (tableStart >= 0) {
    const headerCells = lines[tableStart]
      .trim()
      .slice(1, -1)
      .split("|")
      .map((c) => cleanMarkdownInline(c).toLowerCase());

    let numIdx = headerCells.findIndex((h) =>
      /^(الرقم|رقم|#|no\.?|ref)$/i.test(h) || /الرقم/.test(h)
    );
    if (numIdx < 0) numIdx = 0;

    let fileIdx = headerCells.findIndex((h) =>
      /(ملف|صورة|الصورة|image|file|img)/i.test(h)
    );
    let locationIdx = headerCells.findIndex((h) =>
      /(الجزء|الصفحة|صفحة|الموضع|الطبعة|volume|page)/i.test(h)
    );
    let sourceIdx = headerCells.findIndex(
      (h, idx) =>
        idx !== numIdx &&
        idx !== fileIdx &&
        idx !== locationIdx &&
        /(المصدر|الكتاب|المؤلف|المرجع|source|book)/i.test(h)
    );
    if (sourceIdx < 0) sourceIdx = 1;

    let topicIdx = headerCells.findIndex(
      (h, idx) =>
        idx !== numIdx &&
        idx !== sourceIdx &&
        idx !== fileIdx &&
        idx !== locationIdx &&
        /(موضوع|الوثيقة|الوصف|الشاهد|topic|subject|desc)/i.test(h)
    );
    if (topicIdx < 0) {
      for (let k = 0; k < headerCells.length; k++) {
        if (k !== numIdx && k !== sourceIdx && k !== fileIdx && k !== locationIdx) {
          topicIdx = k;
          break;
        }
      }
    }
    if (topicIdx < 0) topicIdx = 2;

    for (let i = tableStart + 2; i < tableEnd; i++) {
      const row = lines[i].trim();
      const cells = row
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      if (cells.length < 3) continue;

      const numMatch = cleanMarkdownInline(cells[numIdx] || "").match(/(\d+)/);
      if (!numMatch) continue;
      const refNumber = parseInt(numMatch[1], 10);

      const { source: baseSource, bookTitle, author: baseAuthor } =
        splitBookAndAuthor(cells[sourceIdx] || "");
      const location =
        locationIdx >= 0 && cells[locationIdx]
          ? cleanMarkdownInline(cells[locationIdx])
          : "";
      const source = location ? `${baseSource} (${location})` : baseSource;
      const author = location
        ? baseAuthor
          ? `${baseAuthor} • ${location}`
          : location
        : baseAuthor;

      const topic = cleanMarkdownInline(cells[topicIdx] || "");

      let filename = `${refNumber}.jpg`;
      if (fileIdx >= 0 && cells[fileIdx]) {
        const fileCell = cleanMarkdownInline(cells[fileIdx]);
        const filenameMatch = fileCell.match(
          /([^\s`]+\.(?:jpe?g|png|webp|gif))/i
        );
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      } else {
        // Check if any trailing cell happens to hold an explicit image filename
        const lastCell = cleanMarkdownInline(cells[cells.length - 1] || "");
        const filenameMatch = lastCell.match(
          /^([^\s`]+\.(?:jpe?g|png|webp|gif))$/i
        );
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }

      references.push({
        refNumber,
        source,
        bookTitle,
        author,
        topic,
        filename,
      });
    }
  }

  references.sort((a, b) => a.refNumber - b.refNumber);

  // Strip the references section (and preceding --- divider if right above it) from the body
  let bodyWithoutRefTable = content;
  if (tableStart >= 0) {
    let cutStart = refSectionStart >= 0 ? refSectionStart : tableStart;
    // Also trim trailing blank lines & horizontal rule right before the references section
    while (
      cutStart > 0 &&
      (lines[cutStart - 1].trim() === "" || lines[cutStart - 1].trim() === "---")
    ) {
      cutStart--;
    }
    const before = lines.slice(0, cutStart);
    const after = lines.slice(tableEnd);
    bodyWithoutRefTable = [...before, ...after].join("\n").trim();
  }

  return { references, bodyWithoutRefTable };
}

function extractHeadingAndSubtitle(content: string): {
  h1Title: string;
  h3Subtitle: string;
  cleanedBody: string;
} {
  const lines = content.split("\n");
  let h1Title = "";
  let h3Subtitle = "";
  let i = 0;

  while (i < lines.length && lines[i].trim() === "") i++;

  if (i < lines.length && /^#\s+/.test(lines[i])) {
    h1Title = cleanMarkdownInline(lines[i].replace(/^#\s+/, ""));
    i++;
    while (i < lines.length && lines[i].trim() === "") i++;
    if (i < lines.length && /^#{2,3}\s+/.test(lines[i]) && !lines[i].includes("§")) {
      h3Subtitle = cleanMarkdownInline(lines[i].replace(/^#{2,3}\s+/, ""));
      i++;
    }
    while (i < lines.length && lines[i].trim() === "") i++;
    return {
      h1Title,
      h3Subtitle,
      cleanedBody: lines.slice(i).join("\n"),
    };
  }

  return { h1Title: "", h3Subtitle: "", cleanedBody: content };
}

function extractSummary(body: string): string {
  // Look for executive summary blockquote or first meaningful paragraph
  const lines = body.split("\n");
  const quoteLines: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith(">")) {
      const cleaned = cleanMarkdownInline(trimmed.replace(/^>\s*/, ""));
      if (cleaned) quoteLines.push(cleaned);
    } else if (quoteLines.length > 0) {
      break;
    }
  }

  if (quoteLines.length > 0) {
    const joined = quoteLines
      .join(" ")
      .replace(/^◈\s*(?:الملخص التنفيذي|المنهجية وميزان التوثيق)[^:]*:\s*/u, "")
      .trim();
    if (joined.length > 260) {
      return joined.slice(0, 257).trim() + "…";
    }
    return joined;
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (
      trimmed &&
      !trimmed.startsWith("#") &&
      !trimmed.startsWith("---") &&
      !trimmed.startsWith("|")
    ) {
      const cleaned = cleanMarkdownInline(trimmed);
      if (cleaned.length > 40) {
        return cleaned.length > 240 ? cleaned.slice(0, 237).trim() + "…" : cleaned;
      }
    }
  }
  return "";
}

function extractToc(body: string): TocItem[] {
  const toc: TocItem[] = [];
  const lines = body.split("\n");
  let h2Index = 0;

  for (const line of lines) {
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      h2Index++;
      const text = cleanMarkdownInline(h2[1]).replace(/^[§◈❖▪▸]+\s*/u, "").trim();
      toc.push({
        id: `axis-${h2Index}`,
        text,
        level: 2,
      });
    }
  }
  return toc;
}

function stripEraParens(name: string): string {
  return name.replace(/\s*\([^)]*(?:هـ|م)[^)]*\)\s*$/u, "").trim();
}

function deriveDisplayName(title: string, h1Title: string): string {
  // e.g. "أنس بن مالك الأنصاري: دراسة تحقيقية..." -> "أنس بن مالك الأنصاري"
  const cleanedH1 = h1Title.replace(/^[❖◈§]+\s*/u, "").trim();
  if (cleanedH1.includes(":")) {
    const parts = cleanedH1.split(":");
    const right = stripEraParens(parts.slice(1).join(":").trim());
    if (right.length >= 4 && right.length <= 60) return right;
  }
  if (title.includes(":")) {
    const left = stripEraParens(title.split(":")[0].trim());
    if (left.length >= 4 && left.length <= 60) return left;
  }
  return stripEraParens(title || cleanedH1) || "شخصية تاريخية";
}

export function parseReportMarkdown(rawMarkdown: string): ParsedReport {
  const { meta, content } = parseFrontmatter(rawMarkdown);
  const { references, bodyWithoutRefTable } =
    extractReferencesAndStripTable(content);
  const { h1Title, h3Subtitle, cleanedBody } =
    extractHeadingAndSubtitle(bodyWithoutRefTable);

  const title =
    meta.title ||
    h1Title.replace(/^[❖◈§]+\s*/u, "").trim() ||
    "تقرير توثيقي لشخصية تاريخية";
  const subtitle = meta.subtitle || h3Subtitle || "";
  const displayName = meta.display_name || deriveDisplayName(title, h1Title);
  const slug = meta.slug ? slugify(meta.slug) : slugify(displayName);
  const category =
    meta.category ||
    (meta.type === "investigative-report"
      ? "دراسة تحقيقية"
      : meta.type || "دراسة تحقيقية");

  const summary = meta.summary || extractSummary(cleanedBody);
  const toc = extractToc(cleanedBody);

  const wordCount = cleanedBody
    .replace(/[#*`>|_[\]()—–-]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  const readingTime = Math.max(1, Math.round(wordCount / 180));

  return {
    title,
    displayName,
    subtitle,
    slug,
    category,
    summary,
    bodyMarkdown: cleanedBody,
    references,
    toc,
    readingTime,
  };
}
