import type { FilmStage, LineId, MarketingLevel } from "../engine/types";

export const STAGE_LABELS: Record<FilmStage, string> = {
  financing: "融资与条款",
  casting: "组盘",
  shooting: "拍摄",
  post: "后期",
  marketing: "宣发/交付",
  released: "上映/结算",
  cancelled: "已中止",
};

export const STAGE_ORDER: FilmStage[] = [
  "financing",
  "casting",
  "shooting",
  "post",
  "marketing",
  "released",
];

export const LINE_LABELS: Record<LineId, string> = {
  ad: "广告",
  short: "短片",
  mockbuster: "山寨片",
  indie: "独立片",
  commercial: "商业片",
};

export const MARKETING_LABELS: Record<MarketingLevel, string> = {
  none: "不宣传",
  low: "小规模",
  medium: "中等",
  high: "大规模",
};

export const TEMPERAMENT_LABELS = {
  difficult: "难搞",
  normal: "一般",
  easy: "好合作",
} as const;

export const GENDER_LABELS = {
  male: "男主角",
  female: "女主角",
} as const;

export function styleLabel(style: number): string {
  if (style >= 34) return "作者型";
  if (style <= -34) return "商业型";
  return "均衡型";
}
