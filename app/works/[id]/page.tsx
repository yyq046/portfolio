import { getContent, isAdmin } from "../../../lib/server";
import Detail from "./view";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { id } = await params;
  const { preview } = await searchParams;
  const admin = preview === "1" && (await isAdmin());
  const c = await getContent(admin);
  const works = c.projects.filter((x) => !x.deleted);
  const i = works.findIndex((x) => x.id === id);
  if (i < 0) notFound();
  return (
    <Detail
      item={works[i]}
      prev={works[i - 1]}
      next={works[i + 1]}
      preview={admin}
    />
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const content = await getContent();
  const item = content.projects.find((x) => x.id === id);
  if (!item)
    return {
      title: "作品未公开 · 罗晓彤",
      robots: { index: false, follow: false },
    };
  return {
    title: `${item.title} · 罗晓彤创意作品集`,
    description: item.summary || "罗晓彤的个人创意档案",
    openGraph: {
      title: item.title,
      description: item.summary,
      images: item.cover ? [item.cover] : [],
    },
  };
}
