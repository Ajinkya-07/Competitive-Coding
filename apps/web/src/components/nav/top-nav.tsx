"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

export function TopNav() {
  const { user, token, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const isActive = (path: string) => pathname === path;
  const linkBaseClass =
    "hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950";
  const getLinkClass = (path: string) =>
    `${isActive(path) ? "text-white" : ""} ${linkBaseClass}`.trim();

  function handleLogout() {
    logout();
    router.push("/");
  }

  function handleNavClick() {
    setIsMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-xs uppercase tracking-[0.4em] text-slate-300">
          CodeArena
        </Link>
        <nav className="hidden items-center gap-4 text-xs uppercase tracking-[0.3em] text-slate-400 md:flex">
          <Link className={getLinkClass("/")} href="/">
            Home
          </Link>
          <Link className={getLinkClass("/tournaments")} href="/tournaments">
            Tournaments
          </Link>
          <Link className={getLinkClass("/teams")} href="/teams">
            Teams
          </Link>
          <Link className={getLinkClass("/leaderboard")} href="/leaderboard">
            Leaderboard
          </Link>
          <Link className={getLinkClass("/dashboard")} href="/dashboard">
            Dashboard
          </Link>
          {user?.role === "admin" ? (
            <Link className={getLinkClass("/admin")} href="/admin">
              Admin
            </Link>
          ) : null}
        </nav>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            className="rounded-full border border-white/10 bg-slate-950/80 px-3 py-2 text-xs uppercase tracking-[0.3em] text-slate-200 md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            aria-label="Toggle navigation"
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav"
          >
            Menu
          </button>
          {token ? (
            <>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">
                {user?.username}
              </span>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/auth/login?returnTo=${encodeURIComponent(pathname)}`}>Login</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href={`/auth/signup?returnTo=${encodeURIComponent(pathname)}`}>Signup</Link>
              </Button>
            </>
          )}
        </div>
      </div>
      <div
        id="mobile-nav"
        className={
          isMenuOpen
            ? "border-t border-white/10 bg-slate-950/90 px-6 pb-6 pt-4 md:hidden"
            : "hidden"
        }
      >
        <nav className="flex flex-col gap-4 text-xs uppercase tracking-[0.3em] text-slate-300">
          <Link className={getLinkClass("/")} href="/" onClick={handleNavClick}>
            Home
          </Link>
          <Link className={getLinkClass("/tournaments")} href="/tournaments" onClick={handleNavClick}>
            Tournaments
          </Link>
          <Link className={getLinkClass("/teams")} href="/teams" onClick={handleNavClick}>
            Teams
          </Link>
          <Link className={getLinkClass("/leaderboard")} href="/leaderboard" onClick={handleNavClick}>
            Leaderboard
          </Link>
          <Link className={getLinkClass("/dashboard")} href="/dashboard" onClick={handleNavClick}>
            Dashboard
          </Link>
          {user?.role === "admin" ? (
            <Link className={getLinkClass("/admin")} href="/admin" onClick={handleNavClick}>
              Admin
            </Link>
          ) : null}
        </nav>
        <div className="mt-6 flex flex-wrap gap-3">
          {token ? (
            <>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/auth/login?returnTo=${encodeURIComponent(pathname)}`} onClick={handleNavClick}>
                  Login
                </Link>
              </Button>
              <Button size="sm" asChild>
                <Link href={`/auth/signup?returnTo=${encodeURIComponent(pathname)}`} onClick={handleNavClick}>
                  Signup
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
