import { redirect } from "next/navigation";

export default function AdminExamsRedirectPage() {
  redirect("/admin/practice-exam-sets");
}
