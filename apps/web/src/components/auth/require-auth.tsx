"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

interface RequireAuthProps {
  children: React.ReactNode;
}

export function RequireAuth({ children }: RequireAuthProps) {
  const { token, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready) {
      return;
    }
    if (!token) {
      router.replace(`/auth/login?returnTo=${encodeURIComponent(pathname)}`);
    }
  }, [ready, token, router, pathname]);

  if (!token) {
    return (
      <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-8 text-center">
        <h2 className="text-2xl font-semibold text-white">Login required</h2>
        <p className="mt-2 text-sm text-slate-300">
          Sign in to access this area.
        </p>
        <div className="mt-6 flex justify-center">
          <Button asChild size="sm">
            <Link href={`/auth/login?returnTo=${encodeURIComponent(pathname)}`}>Go to login</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
