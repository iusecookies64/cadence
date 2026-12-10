import type { SubjectColorKey } from "@/db/schema";

export interface SubjectColorStyle {
  key: SubjectColorKey;
  label: string;
  dot: string;
  swatch: string;
}

export const SUBJECT_COLORS: SubjectColorStyle[] = [
  {
    key: "forest",
    label: "Forest",
    dot: "bg-[#1F6A52] dark:bg-[#52BA96]",
    swatch: "#1F6A52",
  },
  {
    key: "sienna",
    label: "Sienna",
    dot: "bg-[#B5442A] dark:bg-[#EA7F64]",
    swatch: "#B5442A",
  },
  {
    key: "indigo",
    label: "Indigo",
    dot: "bg-[#374285] dark:bg-[#8E9CF2]",
    swatch: "#374285",
  },
  {
    key: "ochre",
    label: "Ochre",
    dot: "bg-[#B4690E] dark:bg-[#F0B44F]",
    swatch: "#B4690E",
  },
  {
    key: "plum",
    label: "Plum",
    dot: "bg-[#7A3563] dark:bg-[#CC78B0]",
    swatch: "#7A3563",
  },
  {
    key: "teal",
    label: "Teal",
    dot: "bg-[#196774] dark:bg-[#52B4C4]",
    swatch: "#196774",
  },
  {
    key: "slate",
    label: "Slate",
    dot: "bg-[#4A5568] dark:bg-[#9AA6BA]",
    swatch: "#4A5568",
  },
  {
    key: "rose",
    label: "Rose",
    dot: "bg-[#9F364B] dark:bg-[#E3748A]",
    swatch: "#9F364B",
  },
];

const colorMap = new Map<string, SubjectColorStyle>(SUBJECT_COLORS.map((c) => [c.key, c]));

export function getSubjectColor(key: string | null | undefined): SubjectColorStyle {
  return (key && colorMap.get(key)) || SUBJECT_COLORS[0];
}
