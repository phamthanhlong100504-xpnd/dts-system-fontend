import { redirect } from "next/navigation";

export default function AdminExamSessionsRedirectPage() {
  redirect("/admin/practice-exam-sets");
}
