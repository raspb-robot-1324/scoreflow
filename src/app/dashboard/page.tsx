import { redirect } from "next/navigation";

/** Old address, kept working. */
export default function DashboardPage() {
  redirect("/projects");
}
