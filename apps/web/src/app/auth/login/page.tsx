"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";
import { useAuth } from "@/hooks/useAuth";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, loading, error, token, ready } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const returnTo = searchParams.get("returnTo") || "/dashboard";

  useEffect(() => {
    if (ready && token) {
      router.replace(returnTo);
    }
  }, [ready, token, router, returnTo]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await login(email, password);
      router.push(returnTo);
    } catch {
      // Error state is shown by useAuth.
    }
  }

  return (
    <main className="arena-grid min-h-screen px-6 py-12">
      <div className="mx-auto flex w-full max-w-6xl justify-center">
        <AuthCard title="Welcome back" subtitle="Sign in to manage your arena profile.">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="login-email">
              Email
            </label>
            <input
              id="login-email"
              className="w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              placeholder="Email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <label className="sr-only" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              className="w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 text-sm text-slate-200"
              placeholder="Password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            {error ? <p className="text-sm text-neon-pink" role="alert">{error}</p> : null}
            <Button size="lg" className="w-full" disabled={loading}>
              {loading ? "Signing in" : "Sign in"}
            </Button>
          </form>
          <p className="text-sm text-slate-300">
            New here?{" "}
            <Link className="text-neon-cyan" href="/auth/signup">
              Create an account
            </Link>
          </p>
        </AuthCard>
      </div>
    </main>
  );
}
