import { redirect } from "next/navigation";

export default function AdminChaptersRedirectPage() {
  redirect("/admin/questions?tab=chapters");
}
