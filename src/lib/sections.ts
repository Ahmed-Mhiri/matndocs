export type SectionKey = "figures" | "events" | "battles" | "investigations";

export interface SectionDefinition {
  key: SectionKey;
  title: string;
  shortTitle: string;
  singular: string;
  description: string;
  emptyHint: string;
  accent: "burgundy" | "gold" | "emerald" | "slate";
}

export const SECTIONS: SectionDefinition[] = [
  {
    key: "figures",
    title: "الشخصيات والتراجم",
    shortTitle: "الشخصيات",
    singular: "شخصية",
    description:
      "دراسات تحقيقية في سير الشخصيات التاريخية ومواقفها وتحوّلاتها من أمهات المصادر المصوّرة.",
    emptyHint: "ستُضاف دراسات شخصيات جديدة قريباً.",
    accent: "burgundy",
  },
  {
    key: "events",
    title: "الأحداث والوقائع",
    shortTitle: "الأحداث",
    singular: "حدث",
    description:
      "توثيق المنعطفات الكبرى والوقائع السياسية والاجتماعية في التاريخ الإسلامي بالمتن والوثيقة.",
    emptyHint: "ملفات الأحداث والوقائع قيد التحقيق والإعداد للنشر قريباً.",
    accent: "gold",
  },
  {
    key: "battles",
    title: "الحروب والمعارك",
    shortTitle: "المعارك",
    singular: "معركة",
    description:
      "قراءة موثّقة للغزوات والفتوحات والمعارك الفاصلة بمقارنة الروايات وخطوط السير والمصادر.",
    emptyHint: "ملفات الحروب والمعارك قيد التحقيق والإعداد للنشر قريباً.",
    accent: "crimson" as "burgundy",
  },
  {
    key: "investigations",
    title: "القضايا والتحقيقات",
    shortTitle: "التحقيقات",
    singular: "تحقيق",
    description:
      "تحقيقات نقدية في الروايات المتضاربة والإشكالات التاريخية بميزان المصادر الأولية.",
    emptyHint: "ملفات القضايا والتحقيقات قيد الإعداد للنشر قريباً.",
    accent: "emerald",
  },
];

export const SECTION_MAP: Record<SectionKey, SectionDefinition> = {
  figures: SECTIONS[0],
  events: SECTIONS[1],
  battles: SECTIONS[2],
  investigations: SECTIONS[3],
};

export function normalizeSectionKey(input?: string | null): SectionKey {
  if (
    input === "figures" ||
    input === "events" ||
    input === "battles" ||
    input === "investigations"
  ) {
    return input;
  }
  return "figures";
}

export function getSectionMeta(input?: string | null): SectionDefinition {
  return SECTION_MAP[normalizeSectionKey(input)];
}

export function extractYouTubeVideoId(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return id && id.length === 11 ? id : null;
    }
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v && v.length === 11) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) =>
        ["embed", "shorts", "live"].includes(p)
      );
      if (embedIdx >= 0 && parts[embedIdx + 1]?.length === 11) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}
