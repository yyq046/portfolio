import Portfolio from "./portfolio";
import { getContent } from "../lib/server";
export const dynamic = "force-dynamic";
export default async function Page() {
  return <Portfolio content={await getContent()} />;
}
