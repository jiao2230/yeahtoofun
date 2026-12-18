import type {
  DemandEffects,
  GenreId,
  LineId,
  Ratings,
  TechId,
} from "./types";

export interface GenreDef {
  id: GenreId;
  name: string;
  year: number;
  ratingReq?: Partial<Ratings>;
  techReq?: TechId[];
  budgetMult: number;
  weeksMult: number;
  description: string;
  titles: string[];
  concepts: string[];
}

export interface TechDef {
  id: TechId;
  name: string;
  year: number;
  ratingReq?: Partial<Ratings>;
  description: string;
  mode: "production" | "distribution";
  costPct?: number;
  quality?: number;
  typeFit?: number;
  market?: number;
  boxOfficePct?: number;
  homeVideoMult?: number;
  marketingCostMult?: number;
  genres?: GenreId[];
  lines?: LineId[];
  effectText: string;
}

export interface LineDef {
  id: LineId;
  name: string;
  description: string;
  baseBudget: number;
  productionMin: number;
  baseWeeks: number;
  featureFilm: boolean;
  awardsEligible: boolean;
}

export interface CraftDemandDef {
  key: string;
  label: string;
  detail: string;
  effects: DemandEffects;
  constraint?: "noCgi" | "unknownLeads";
}

export const GENRES: Record<GenreId, GenreDef> = {
  action: {
    id: "action",
    name: "动作",
    year: 1998,
    budgetMult: 1.15,
    weeksMult: 1.05,
    description: "高概念、强动作场面，商业性稳定。",
    titles: ["午夜追击", "钢铁边缘", "最后一颗子弹", "风暴行动", "亡命公路", "黑刃"],
    concepts: [
      "一个退役特工被旧日任务重新拖回战场。",
      "货车司机在二十四小时内横穿三座城市。",
      "失忆的保镖必须找出谁在追杀他。",
    ],
  },
  comedy: {
    id: "comedy",
    name: "喜剧",
    year: 1998,
    budgetMult: 0.9,
    weeksMult: 0.9,
    description: "受众广、成本可控，靠剧本与明星。",
    titles: ["整蛊大作战", "今天也要开心", "相亲奇遇记", "老板不在家", "乌龙特工队", "笑到最后"],
    concepts: [
      "两个互不相识的伴郎被误认成新郎。",
      "公司团建变成了荒岛求生。",
      "一位严肃的会计误入一场即兴喜剧夏令营。",
    ],
  },
  horror: {
    id: "horror",
    name: "恐怖",
    year: 1998,
    budgetMult: 0.75,
    weeksMult: 0.9,
    description: "低成本、高波动、高回报，新人友好。",
    titles: ["旧宅回声", "第七层", "夜半来客", "镜中的人", "无声尖叫", "荒村"],
    concepts: [
      "搬进老宅的一家人发现录音机里多出了一段不属于他们的声音。",
      "一场午夜直播，观众看见了一个不该出现在镜头里的孩子。",
      "六个人醒来时，发现自己在同一栋楼的不同年份。",
    ],
  },
  romance: {
    id: "romance",
    name: "爱情",
    year: 1998,
    budgetMult: 0.8,
    weeksMult: 0.9,
    description: "中低成本、档期敏感、依赖明星。",
    titles: ["春日来信", "海边的约定", "午夜航班", "错过的你", "恋爱进行时", "风从南方来"],
    concepts: [
      "两个在旧书店里留下书签的人，从未见过彼此。",
      "分手七年后，他们在同一班夜航飞机上重逢。",
      "一个讨厌节日的女孩被迫策划整座小镇的圣诞活动。",
    ],
  },
  crime: {
    id: "crime",
    name: "犯罪",
    year: 1998,
    budgetMult: 0.9,
    weeksMult: 1.0,
    description: "中成本、口碑与奖项向，独立片常客。",
    titles: ["暗巷", "罪与罚的边界", "失踪人口", "黑钱", "午夜档案", "无名者"],
    concepts: [
      "一桩旧案的重启，把退休警探和他的证人都拖回了那个雨夜。",
      "小报记者追查一桩失踪案，却成了下一条新闻。",
      "一个家族企业的账本，记录着三代人的谎言。",
    ],
  },
  drama: {
    id: "drama",
    name: "剧情",
    year: 1998,
    budgetMult: 0.85,
    weeksMult: 1.0,
    description: "低成本、奖项与声望来源；票房上限较低。",
    titles: ["漫长的告别", "父亲的电影", "潮汐", "我们的小城", "沉默的河流", "远方"],
    concepts: [
      "父亲去世后，女儿接手了他的电影放映厅。",
      "一个南方小镇在洪水退去后的第一个夏天。",
      "一位母亲用十二年时间等待一封早已寄出的信。",
    ],
  },
  war: {
    id: "war",
    name: "战争/历史",
    year: 1998,
    ratingReq: { production: 2 },
    budgetMult: 1.35,
    weeksMult: 1.2,
    description: "高成本、大场面、奖项向。",
    titles: ["烽火岁月", "最后的防线", "渡江", "战地记者", "铁血山河", "黎明之前"],
    concepts: [
      "一支战地摄影队在围城中的最后三天。",
      "一位通信兵在炮火中寻找失散的弟弟。",
      "停战前夜，两个敌对的哨兵隔着一片麦田对话。",
    ],
  },
  scifi: {
    id: "scifi",
    name: "科幻",
    year: 1998,
    techReq: ["cgi"],
    budgetMult: 1.5,
    weeksMult: 1.2,
    description: "高概念、视效、商业；CGI 质量直接影响成败。",
    titles: ["星海回声", "第二地球", "时间裂缝", "月面基地", "人造黎明", "引力之外"],
    concepts: [
      "人类收到来自自家卫星的求救信号。",
      "一支科考队发现月球背面有一扇门。",
      "记忆可以被交易之后，一个男人决定买回自己的童年。",
    ],
  },
  disaster: {
    id: "disaster",
    name: "灾难",
    year: 1998,
    ratingReq: { production: 2 },
    budgetMult: 1.45,
    weeksMult: 1.15,
    description: "1990 年代灾难浪潮；高成本，随市场热度波动。",
    titles: ["末日风暴", "海啸之后", "熔城", "极寒纪元", "失控列车", "天空坠落"],
    concepts: [
      "一场永不停歇的海啸逼近三座沿海城市。",
      "全球气温骤降，最后一批人向赤道迁移。",
      "一列失控的高速列车驶向一座正在关闭的大桥。",
    ],
  },
  animation: {
    id: "animation",
    name: "动画",
    year: 1998,
    budgetMult: 1.25,
    weeksMult: 1.35,
    description: "家庭向、周期长、可续集；手绘与 CG 两条路线。",
    titles: ["云上小镇", "会说话的猫", "星星管理员", "纸飞机", "森林邮差", "月球兔子"],
    concepts: [
      "一只不会飞的小鸟成了云上邮局的邮差。",
      "一个孩子发现月亮其实是一只困倦的鲸鱼。",
      "一座小镇的夜晚，所有路牌都开始悄悄换位置。",
    ],
  },
  mockumentary: {
    id: "mockumentary",
    name: "伪纪录片",
    year: 1999,
    ratingReq: { production: 1 },
    techReq: ["digitalCamera"],
    budgetMult: 0.45,
    weeksMult: 0.75,
    description: "极低成本、高话题性、命中率波动大。",
    titles: ["真实拍摄", "纪录片计划", "局内人", "镜头之外", "我们拍到了", "野生导演"],
    concepts: [
      "一个摄制组跟拍了一群自称会飞的人。",
      "纪录片导演决定拍下自己拍不下去的过程。",
      "一座小镇坚称他们的影子在去年冬天集体出走。",
    ],
  },
  fantasy: {
    id: "fantasy",
    name: "奇幻",
    year: 2000,
    ratingReq: { production: 3 },
    techReq: ["cgi"],
    budgetMult: 1.55,
    weeksMult: 1.25,
    description: "高成本、世界观、续集；动作捕捉可进一步加强。",
    titles: ["龙之谷", "月影王国", "最后的法师", "迷雾森林", "王座之诗", "精灵之心"],
    concepts: [
      "一个被逐出王国的法师必须找回自己失去的名字。",
      "最后的龙骑士为一颗未孵化的蛋寻找归处。",
      "一张会改写每个人命运的地图落在了一个铁匠手里。",
    ],
  },
  superhero: {
    id: "superhero",
    name: "超级英雄",
    year: 2000,
    ratingReq: { production: 3, commercial: 2 },
    techReq: ["cgi"],
    budgetMult: 1.75,
    weeksMult: 1.25,
    description: "高成本、高回报、可续集；后期有疲劳风险。",
    titles: ["闪电之城", "暗影英雄", "钢铁之翼", "命运之盾", "超能学院", "午夜侠客"],
    concepts: [
      "一个害怕高处的年轻人突然成了城市的唯一英雄。",
      "一个反派决定伪装成英雄，却意外成了真的。",
      "两位超能力者必须分享同一份力量，才能阻止一场灾难。",
    ],
  },
};

export const TECHS: TechDef[] = [
  {
    id: "cgi",
    name: "早期 CGI",
    year: 1998,
    ratingReq: { production: 2 },
    description: "计算机视效开始进入主流商业片。",
    mode: "production",
    costPct: 0.06,
    quality: 4,
    typeFit: 4,
    genres: ["action", "scifi", "fantasy", "superhero", "disaster", "animation"],
    effectText: "视效更强（质量 +4、类型契合 +4），预算至少 +6%",
  },
  {
    id: "digitalCamera",
    name: "数字摄影机",
    year: 1999,
    ratingReq: { production: 2 },
    description: "低成本拍摄与快速制作的新选择。",
    mode: "production",
    costPct: -0.04,
    quality: -1,
    effectText: "预算至少 −4%，但画面质感略逊（质量 −1）",
  },
  {
    id: "di",
    name: "数字中间片",
    year: 2000,
    ratingReq: { production: 2 },
    description: "整片数字调色与后期控制。",
    mode: "production",
    costPct: 0.02,
    quality: 3,
    lines: ["short", "mockbuster", "indie", "commercial"],
    effectText: "成片质量 +3，预算至少 +2%",
  },
  {
    id: "cgAnimation",
    name: "CG 动画",
    year: 1998,
    ratingReq: { production: 3 },
    description: "全 CG 动画长片的制作能力。",
    mode: "production",
    costPct: 0.08,
    quality: 5,
    typeFit: 4,
    market: 2,
    genres: ["animation"],
    effectText: "动画质量 +5、类型契合 +4、市场 +2，预算至少 +8%",
  },
  {
    id: "motionCapture",
    name: "动作捕捉",
    year: 2002,
    ratingReq: { production: 3 },
    description: "让怪物与超级英雄的表演更可信。",
    mode: "production",
    costPct: 0.06,
    quality: 4,
    typeFit: 4,
    genres: ["action", "scifi", "fantasy", "superhero"],
    effectText: "质量 +4、类型契合 +4，预算至少 +6%",
  },
  {
    id: "dci",
    name: "DCI 数字影院",
    year: 2005,
    ratingReq: { commercial: 2 },
    description: "数字拷贝降低发行成本，便于扩大放映。",
    mode: "distribution",
    boxOfficePct: 0.03,
    lines: ["mockbuster", "indie", "commercial"],
    effectText: "发行更广，预期票房 +3%",
  },
  {
    id: "bluray",
    name: "Blu-ray",
    year: 2006,
    ratingReq: { commercial: 2 },
    description: "新一轮家庭娱乐格式。",
    mode: "distribution",
    homeVideoMult: 1.25,
    lines: ["short", "mockbuster", "indie", "commercial"],
    effectText: "家庭娱乐收入 ×1.25",
  },
  {
    id: "internetMarketing",
    name: "网络营销",
    year: 2007,
    ratingReq: { commercial: 2 },
    description: "网站、论坛与早期社交媒体成为宣传渠道。",
    mode: "distribution",
    marketingCostMult: 0.85,
    lines: ["short", "mockbuster", "indie", "commercial"],
    effectText: "宣传成本 ×0.85",
  },
  {
    id: "imax3d",
    name: "3D/IMAX",
    year: 2009,
    ratingReq: { production: 3, commercial: 3 },
    description: "商业大片的高票价、高规格放映。",
    mode: "production",
    costPct: 0.08,
    market: 4,
    boxOfficePct: 0.1,
    lines: ["commercial"],
    effectText: "仅商业片：市场 +4、预期票房 +10%，预算至少 +8%",
  },
  {
    id: "largeFormat",
    name: "大画幅数字摄影",
    year: 2010,
    ratingReq: { production: 4, prestige: 2 },
    description: "高规格数字摄影成为顶级制作标配。",
    mode: "production",
    costPct: 0.06,
    quality: 3,
    typeFit: 2,
    market: 2,
    lines: ["mockbuster", "indie", "commercial"],
    effectText: "质量 +3、类型契合 +2、市场 +2，预算至少 +6%",
  },
];

export const LINES: Record<LineId, LineDef> = {
  ad: {
    id: "ad",
    name: "广告",
    description: "接客户单，周期短、现金快；客户要求替代投资方条款。",
    baseBudget: 80_000,
    productionMin: 25_000,
    baseWeeks: 3,
    featureFilm: false,
    awardsEligible: false,
  },
  short: {
    id: "short",
    name: "短片",
    description: "低成本短片，可报名电影节、参评最佳短片。",
    baseBudget: 180_000,
    productionMin: 70_000,
    baseWeeks: 5,
    featureFilm: false,
    awardsEligible: true,
  },
  mockbuster: {
    id: "mockbuster",
    name: "山寨片",
    description: "跟风当前热门类型，快拍快上；回报快但口碑风险高。",
    baseBudget: 600_000,
    productionMin: 250_000,
    baseWeeks: 10,
    featureFilm: true,
    awardsEligible: true,
  },
  indie: {
    id: "indie",
    name: "独立片",
    description: "从市场选剧本，自筹与投资并行；票房与奖项兼顾。",
    baseBudget: 1_500_000,
    productionMin: 500_000,
    baseWeeks: 18,
    featureFilm: true,
    awardsEligible: true,
  },
  commercial: {
    id: "commercial",
    name: "商业片",
    description: "后期解锁：重投资、大明星、大特效、全球发行。",
    baseBudget: 20_000_000,
    productionMin: 8_000_000,
    baseWeeks: 36,
    featureFilm: true,
    awardsEligible: true,
  },
};

export const CRAFT_DEMANDS: Record<GenreId, CraftDemandDef[]> = {
  action: [
    {
      key: "stunts",
      label: "真实特技，不用数字替身",
      detail: "“观众闻得出渲染农场的味道。”",
      effects: { costPct: 0.06, quality: 3, typeFit: 2 },
    },
  ],
  comedy: [
    {
      key: "improv",
      label: "即兴拍摄",
      detail: "“剧本只是电影给自己的一个建议。”",
      effects: { costPct: -0.01, quality: 2, market: 2 },
    },
  ],
  horror: [
    {
      key: "practical",
      label: "实拍特效，原创怪物",
      detail: "“委员会从来没画出一只像样的怪物。”",
      effects: { costPct: 0.04, quality: 3, typeFit: 2 },
      constraint: "noCgi",
    },
  ],
  romance: [
    {
      key: "unknown-leads",
      label: "实景拍摄，用新人主演",
      detail: "“明星会把他们的行李带进每一个镜头。”",
      effects: { costPct: 0.03, quality: 2, market: -1 },
      constraint: "unknownLeads",
    },
  ],
  crime: [
    {
      key: "unknown-leads",
      label: "实景拍摄，用新人主演",
      detail: "“明星会把他们的行李带进每一个镜头。”",
      effects: { costPct: 0.03, quality: 2, market: -1 },
      constraint: "unknownLeads",
    },
  ],
  drama: [
    {
      key: "unknown-leads",
      label: "实景拍摄，用新人主演",
      detail: "“明星会把他们的行李带进每一个镜头。”",
      effects: { costPct: 0.03, quality: 2, market: -1 },
      constraint: "unknownLeads",
    },
  ],
  war: [
    {
      key: "practical-war",
      label: "大规模实景与真实特技",
      detail: "“天气是第二主演。”",
      effects: { costPct: 0.08, quality: 4, typeFit: 3 },
    },
  ],
  scifi: [
    {
      key: "practical-scifi",
      label: "实拍特效，原创怪物设计",
      detail: "“委员会从来没画出一只像样的怪物。”",
      effects: { costPct: 0.06, quality: 4, typeFit: 3 },
      constraint: "noCgi",
    },
  ],
  disaster: [
    {
      key: "practical-disaster",
      label: "实拍灾难场面",
      detail: "“如果它不在现场，它就不在电影里。”",
      effects: { costPct: 0.08, quality: 4, typeFit: 3 },
      constraint: "noCgi",
    },
  ],
  animation: [
    {
      key: "hand-drawn",
      label: "坚持手绘，原创角色设计",
      detail: "“一只由委员会画出来的怪物，从来不会动。”",
      effects: { costPct: 0.04, quality: 3, typeFit: 3 },
      constraint: "noCgi",
    },
  ],
  mockumentary: [
    {
      key: "handheld",
      label: "手持拍摄、即兴对白",
      detail: "“它应该像被抓住，而不是被安排。”",
      effects: { costPct: -0.02, quality: 2, market: 2 },
    },
  ],
  fantasy: [
    {
      key: "practical-fantasy",
      label: "实拍特效，原创怪物设计",
      detail: "“委员会从来没画出一只像样的怪物。”",
      effects: { costPct: 0.06, quality: 4, typeFit: 3 },
      constraint: "noCgi",
    },
  ],
  superhero: [
    {
      key: "practical-superhero",
      label: "真实特技与实拍特效",
      detail: "“让观众相信它真的发生了。”",
      effects: { costPct: 0.07, quality: 3, typeFit: 3 },
      constraint: "noCgi",
    },
  ],
};

export const TUNING = {
  initialCash: 2_000_000,
  initialRatings: { prestige: 1, commercial: 1, production: 1 } satisfies Ratings,
  overheadBase: 12_000,
  overheadPerRating: 1_500,
  bankruptcyWeeks: 8,
  commercialUnlock: {
    prestige: 2,
    commercial: 3,
    production: 3,
    cash: 5_000_000,
  },
  scoreWeights: {
    quality: 0.35,
    typeFit: 0.2,
    market: 0.25,
    cycle: 0.1,
    boxOffice: 0.1,
  },
  awardDirectorWeights: {
    quality: 0.4,
    typeFit: 0.3,
    cycle: 0.2,
    market: 0.1,
  },
  sequelThreshold: { boxOffice: 65, market: 70 },
  repeatDirector: { quality: 5, discount: 0.1 },
  marketing: {
    none: { costPct: 0, bonus: -2 },
    low: { costPct: 0.02, bonus: 2 },
    medium: { costPct: 0.05, bonus: 5 },
    high: { costPct: 0.1, bonus: 9 },
  },
  post: {
    musicOriginalCostPct: 0.015,
    vfxDigitalCostPct: 0.025,
  },
  lineGrossMultiple: {
    mockbuster: 1.6,
    indie: 1.6,
    commercial: 2.2,
  },
  revenue: {
    theatricalShare: 0.5,
    homeVideoShare: 0.2,
    tvShare: 0.08,
  },
  sequelGrossMult: 1.15,
  minWeeks: 2,
  maxWeeks: 60,
  maxBudget: 250_000_000,
} as const;

export const RIVAL_STUDIO_NAMES = ["北辰影业", "赤焰电影", "银幕工坊"];
export const INVESTOR_NAMES = ["远见资本", "灯塔基金", "北岸投资", "金穗影业", "候鸟资本"];
export const CLIENT_NAMES = ["星河汽水", "北辰汽车", "云雀手机", "蓝鲸运动", "白鹿银行", "海盐饮料", "长风家电"];
export const WRITER_NAMES = [
  "顾青禾", "陈叙白", "林晚舟", "沈知远", "许南乔", "江一苇", "苏见月", "程砚秋",
  "叶弥生", "方既明", "宋辞", "唐未晚", "秦望舒", "韩松影", "夏木", "梁听澜",
];

export const MALE_NAMES = [
  "周远", "林深", "陈默", "沈砚", "顾川", "陆衡", "许朗", "苏行", "程野", "叶舟",
  "江澄", "方宁", "宋清", "唐礼", "白遥", "秦安", "韩叙", "夏至", "梁北", "温言",
  "贺临", "季白", "陶然", "钟离",
];

export const FEMALE_NAMES = [
  "周宁", "林棠", "陈晚", "沈雾", "顾梨", "陆夏", "许知", "苏遥", "程月", "叶初",
  "江眠", "方歌", "宋意", "唐微", "白樱", "秦然", "韩嘉", "夏语", "梁柔", "温南",
  "贺青", "季秋", "陶清", "钟念",
];

export const GENRE_IDS: GenreId[] = [
  "action", "comedy", "horror", "romance", "crime", "drama", "war",
  "scifi", "disaster", "animation", "mockumentary", "fantasy", "superhero",
];

export const TECH_IDS: TechId[] = TECHS.map((tech) => tech.id);

export const TECH_BY_ID: Record<TechId, TechDef> = Object.fromEntries(
  TECHS.map((tech) => [tech.id, tech]),
) as Record<TechId, TechDef>;

export const GENRE_BY_ID = GENRES;
