export const tables = [
  "profiles",
  "skills",
  "projects",
  "project_blocks",
  "categories",
  "tags",
  "social_accounts",
  "social_posts",
  "social_metrics",
  "experiences",
  "media_assets",
  "site_settings",
] as const;
export type Table = (typeof tables)[number];
export type Block = {
  id: string;
  type: string;
  text?: string;
  url?: string;
  urls?: string[];
  layout?: string;
  caption?: string;
  poster?: string;
};
export type Item = {
  id: string;
  title?: string;
  name?: string;
  status: string;
  sort: number;
  deleted: number;
  updated: string;
  sample?: boolean;
  category?: string;
  cover?: string;
  summary?: string;
  date?: string;
  role?: string;
  result?: string;
  background?: string;
  concept?: string;
  tags?: string;
  tools?: string;
  url?: string;
  featured?: boolean;
  pinned?: boolean;
  blocks?: Block[];
  [key: string]: any;
};
export type Content = Record<Table, Item[]>;
export const initialProfile = {
  id: "main",
  name: "罗晓彤",
  major: "会展策划与管理",
  headline: "个人创意作品集",
  subtitle: "活动策划 / 新媒体运营 / 美工设计 / 视频剪辑",
  intro:
    "你好，我是罗晓彤，一名会展策划与管理专业的学生。我热衷于将创意转化为实际成果，擅长活动策划、新媒体运营、美工设计及视频剪辑。我喜欢探索不同形式的创意表达，通过文字、影像、视觉设计和活动体验，记录灵感、传递观点，并让每一个想法拥有被看见的可能。",
  philosophy: "让灵感不止于想象，让创意真正发生。",
  position:
    "具有创意思维、视觉审美、内容创作能力与项目执行能力的综合型创意实践者。",
  career: "活动策划 · 内容创作",
  phone: "1992767889",
  wechat: "LxtfollowOandA3007",
  email: "2241392985@qq.com",
  status: "published",
  sort: 0,
  deleted: 0,
  updated: "",
} as Item;
export const skillNames = ["活动策划", "新媒体运营", "美工设计", "视频剪辑"];
export const skillLists = [
  "活动创意构思、活动主题设计、活动流程策划、项目方案撰写、活动预算规划、现场执行与协调、应急预案制定",
  "内容选题策划、社交媒体账号运营、图文及短视频内容创作、标题与文案撰写、用户互动、内容数据分析、社交媒体传播策划",
  "海报设计、社交媒体封面设计、创意视觉排版、PPT视觉设计、品牌视觉设计、图片处理、创意拼贴",
  "短视频脚本策划、视频素材整理、视频剪辑与节奏控制、字幕及音效制作、视频转场设计、视频色彩调整、社交媒体视频内容制作",
];
export function emptyContent(): Content {
  return Object.fromEntries(tables.map((t) => [t, []])) as unknown as Content;
}
export const safeUrl = (u?: string) =>
  u && (/^https?:\/\//i.test(u) || /^\/(?!\/)/.test(u)) ? u : "";
