"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

interface RequireAdminProps {
  children: React.ReactNode;
}

export function RequireAdmin({ children }: RequireAdminProps) {
  const { token, user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready) {
      return;
    }
    if (!token) {
      router.replace(`/auth/login?returnTo=${encodeURIComponent(pathname)}`);
      return;
    }
    if (user?.role !== "admin") {
      router.replace("/dashboard");
    }
  }, [ready, token, user?.role, router, pathname]);

  if (!token || user?.role !== "admin") {
    return null;
  }

  return <>{children}</>;
}
