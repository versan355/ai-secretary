import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import Sidebar from "@/components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session.userId) redirect("/login");
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar email={session.email || ""} />
      <div className="flex-1 flex flex-col min-w-0">{children}</div>
    </div>
  );
}
