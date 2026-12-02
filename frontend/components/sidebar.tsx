"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

const links = [
  { href: "/documents", label: "Documents" },
  { href: "/voice", label: "Voice" },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  async function onLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <aside className="flex w-56 flex-col border-r p-4">
      <h1 className="mb-6 text-lg font-semibold">IntelliSaaS</h1>
      <nav className="flex flex-1 flex-col gap-1">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-md px-3 py-2 text-sm ${
              pathname.startsWith(l.href) ? "bg-muted font-medium" : "hover:bg-muted/50"
            }`}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <Button variant="outline" onClick={onLogout}>Log out</Button>
    </aside>
  );
}
