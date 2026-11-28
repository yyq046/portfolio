import type { Item } from "./model";

// Descriptions grounded in the supplied covers. Authored CMS summaries take priority.
const introductions: Record<string, string> = {
  "file-d4b4eed59a3f5018ea5bbef7":
    "粉色日系月刊封面，以人物摄影、日期编排和多层文字组合，营造轻盈的青春杂志感。",
  "file-a41ae34c4989f113ac85a5d8":
    "将人物、星尘、云海与发光之门叠合，用冷色光影和流动字体构建梦核氛围。",
  "file-f91b7856e5460b8dbb9abc21":
    "银色星星与深色地景交织，人物切片和荧光绿色块形成节奏鲜明的拼贴海报。",
  "file-1e3346c72761668d99aaff3f":
    "以“自我之色”为主题的毕业派对封面，结合手写彩字、便签和涂鸦，呈现青春与童趣。",
  "file-54e7d18bd57985c977edc6fd":
    "以 NCT WISH 演唱会为主题，将花卉、天空与立体字形组合，构成带有未来感的视觉花园。",
  "file-8c509232ca960a5e781e947a":
    "以 SMTOWN LIVE 为主题的会展活动案例演示，共 21 页，采用粉色封面与醒目标题编排。",
  "file-f7c8c44769676facc13acb00":
    "围绕“相信劳动人民的力量”的主题演示，以茶田影像与绿色几何版式呈现劳动之美，共 13 页。",
  "file-b4cf1b450822a074cc97f007":
    "以“当代年轻人为何痴迷玩偶”为主题的 8 页演示，运用卡通形象与暖色版式呈现话题。",
  "file-4d143f05a9af184563e99576":
    "以河南旅游为主题的 17 页演示，通过古建筑影像、山水意境和中文标题展现地域文化。",
};

export function galleryIntroduction(item: Item) {
  const summary = item.summary?.trim() || "";
  const generic =
    !summary ||
    summary.startsWith("视觉设计作品，") ||
    /^共 \d+ 页的 PPT 作品，/.test(summary);
  return (
    (generic && introductions[item.id]) ||
    summary ||
    `${item.title}，${item.category || "创意"}作品。点击查看完整项目。`
  );
}
