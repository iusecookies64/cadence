import type { SubjectColorKey } from "@/db/schema";

export interface SubjectColorStyle {
  key: SubjectColorKey;
  label: string;
  dot: string;
  bg: string;
  text: string;
  border: string;
  swatch: string;
}

export const SUBJECT_COLORS: SubjectColorStyle[] = [
  {
    key: "forest",
    label: "Forest",
    dot: "bg-[#1F6A52]",
    bg: "bg-[#ECF6F2]",
    text: "text-[#195642]",
    border: "border-[#C4E1D6]",
    swatch: "#1F6A52",
  },
  {
    key: "sienna",
    label: "Sienna",
    dot: "bg-[#B5442A]",
    bg: "bg-[#FDF1EC]",
    text: "text-[#92351F]",
    border: "border-[#F2CFC2]",
    swatch: "#B5442A",
  },
  {
    key: "indigo",
    label: "Indigo",
    dot: "bg-[#374285]",
    bg: "bg-[#EEF0FA]",
    text: "text-[#2A336A]",
    border: "border-[#CBD1ED]",
    swatch: "#374285",
  },
  {
    key: "ochre",
    label: "Ochre",
    dot: "bg-[#B4690E]",
    bg: "bg-[#FEF6E7]",
    text: "text-[#8C5009]",
    border: "border-[#F1DDB7]",
    swatch: "#B4690E",
  },
  {
    key: "plum",
    label: "Plum",
    dot: "bg-[#7A3563]",
    bg: "bg-[#F8EEF4]",
    text: "text-[#61284E]",
    border: "border-[#E6C7DB]",
    swatch: "#7A3563",
  },
  {
    key: "teal",
    label: "Teal",
    dot: "bg-[#196774]",
    bg: "bg-[#EAF5F7]",
    text: "text-[#13505B]",
    border: "border-[#C0DFE5]",
    swatch: "#196774",
  },
  {
    key: "slate",
    label: "Slate",
    dot: "bg-[#4A5568]",
    bg: "bg-[#F0F2F5]",
    text: "text-[#363F4F]",
    border: "border-[#D2D7E0]",
    swatch: "#4A5568",
  },
  {
    key: "rose",
    label: "Rose",
    dot: "bg-[#9F364B]",
    bg: "bg-[#FBEEF1]",
    text: "text-[#7E293A]",
    border: "border-[#ECC9D1]",
    swatch: "#9F364B",
  },
];

const colorMap = new Map<string, SubjectColorStyle>(SUBJECT_COLORS.map((c) => [c.key, c]));

export function getSubjectColor(key: string | null | undefined): SubjectColorStyle {
  return (key && colorMap.get(key)) || SUBJECT_COLORS[0];
}
