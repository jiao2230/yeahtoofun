import type { EventOption, LineId } from "./types";

export interface FilmEventTemplate {
  id: string;
  title: string;
  body: string;
  lines?: LineId[];
  options: EventOption[];
}

export const FILM_EVENTS: FilmEventTemplate[] = [
  {
    id: "injured-star",
    title: "主演受伤",
    body: "开机刚到一半，主演在片场扭伤脚踝。医生建议至少休息两周，剧组所有人都看向你。",
    options: [
      { id: "delay", label: "延期两周，等主演恢复", detail: "进度慢下来，但片子完整。", weeks: 2, costPct: 0.01 },
      {
        id: "replace",
        label: "换角重拍",
        detail: "重新找演员、补拍已有镜头。",
        costPct: 0.02,
        quality: -5,
        market: -2,
        satisfaction: -5,
      },
      { id: "push", label: "带伤硬拍", detail: "省钱，但状态不会好。", quality: -3, satisfaction: -5 },
    ],
  },
  {
    id: "overrun",
    title: "严重超支",
    body: "美术、场地和特效的费用一起失控。财务把一张超支单放在你桌上。",
    options: [
      { id: "pay", label: "追加预算", detail: "用现金填上窟窿。", costPct: 0.05 },
      { id: "cut", label: "砍掉两场重头戏", detail: "省下钱，但片子会缺一块。", quality: -4, typeFit: -2 },
      { id: "stop", label: "停拍", detail: "已经投进去的钱收不回来。", cancel: true },
    ],
  },
  {
    id: "investor-director-clash",
    title: "投资方与导演正面冲突",
    body: "投资方要求改结局、加一场更“好卖”的戏。导演把剧本摔在桌上，说这已经不是他的电影。",
    lines: ["mockbuster", "indie", "commercial"],
    options: [
      { id: "director", label: "支持导演", detail: "保留作者表达，但投资方会记仇。", quality: 4, market: -2, satisfaction: 10 },
      { id: "investor", label: "支持投资方", detail: "更商业，导演会不高兴。", quality: -2, market: 4, satisfaction: -10 },
      { id: "compromise", label: "折中修改", detail: "花点钱，让两边都勉强接受。", costPct: 0.01, quality: 1, satisfaction: -2 },
    ],
  },
  {
    id: "weather",
    title: "天气与场地",
    body: "连续三天的外景拍摄全被大雨毁掉。制片主任拿着天气预报站在你旁边。",
    options: [
      { id: "wait", label: "等天气好转", detail: "延期，但不伤质量。", weeks: 2 },
      { id: "stage", label: "转棚拍", detail: "花钱把景搭进棚里。", costPct: 0.02, quality: -2 },
      { id: "risk", label: "冒险继续拍", detail: "省钱，但镜头会露怯。", quality: -3 },
    ],
  },
  {
    id: "scandal",
    title: "演员丑闻",
    body: "一位主演的私生活登上头条。媒体堵在片场门口，投资方的电话一个接一个。",
    lines: ["short", "mockbuster", "indie", "commercial"],
    options: [
      { id: "replace", label: "换角", detail: "重拍部分镜头，止损。", costPct: 0.02, quality: -4, market: -2 },
      { id: "pr", label: "公关处理", detail: "花钱压新闻。", costPct: 0.03, market: -1 },
      { id: "ignore", label: "不回应", detail: "等风头过去。", market: -5 },
    ],
  },
  {
    id: "client-change",
    title: "客户临时改需求",
    body: "客户看完样片后，突然要求改方向。交付期就在眼前。",
    lines: ["ad", "short"],
    options: [
      { id: "comply", label: "照做", detail: "按客户的新要求补拍。", costPct: 0.03, quality: -2 },
      { id: "compromise", label: "协商折中", detail: "只改最关键的部分。", costPct: 0.01, quality: -1 },
      { id: "refuse", label: "拒绝", detail: "坚持原方案，客户会不高兴。", satisfaction: -3, market: -2 },
    ],
  },
];
