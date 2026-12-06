import { redirect } from "next/navigation";

export default function HistoryRedirectPage() {
  redirect("/results?tab=history");
}
