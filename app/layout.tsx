import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL(
    "https://luo-xiaotong-creative-archive.savorysquid2052.chatgpt.site",
  ),
  title: "罗晓彤 · 个人创意作品集",
  description:
    "活动策划、新媒体运营、美工设计与视频剪辑。让灵感不止于想象，让创意真正发生。",
  openGraph: {
    title: "罗晓彤 · 个人创意作品集",
    description: "一本关于创意、观察与表达的数字杂志。",
    images: ["/assets/photo-1.jpg"],
    locale: "zh_CN",
  },
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
