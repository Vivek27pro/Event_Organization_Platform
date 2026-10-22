import { requireUser } from "@/lib/permissions";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Enforces active authenticated session & immediately blocks disabled accounts
  await requireUser();

  return <>{children}</>;
}
