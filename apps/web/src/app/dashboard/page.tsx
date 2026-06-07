"use client";

import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/components/auth/require-auth";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { createSocket, joinPresence } from "@/services/socket";
import {
  acceptFriendRequest,
  listFriendRequests,
  listFriends,
  removeFriend,
  sendFriendRequest,
  type FriendRequest,
  type FriendUser
} from "@/services/friends";
import { listNotifications, markNotificationRead, type NotificationItem } from "@/services/notifications";
import { listTournaments, type Tournament } from "@/services/tournaments";
import { formatRelativeDate } from "@/services/dashboard";
import { listMatchHistory, listTournamentHistory, type MatchHistoryItem, type TournamentHistoryItem } from "@/services/history";

export default function DashboardPage() {
  const { user, logout, token } = useAuth();
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [matchHistory, setMatchHistory] = useState<MatchHistoryItem[]>([]);
  const [tournamentHistory, setTournamentHistory] = useState<TournamentHistoryItem[]>([]);
  const [friendTargetId, setFriendTargetId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!user?.id) {
      return;
    }

    if (!token) {
      return;
    }

    const socket = createSocket(token);
    joinPresence(socket);

    const handleNotification = (notification: NotificationItem) => {
      setNotifications((prev) => [notification, ...prev]);
    };

    const handleFriendRequest = async () => {
      if (!token) {
        return;
      }
      try {
        const requestsData = await listFriendRequests(token);
        setRequests(requestsData);
      } catch {
        // Ignore background refresh errors.
      }
    };

    const handleFriendAccepted = async () => {
      if (!token) {
        return;
      }
      try {
        const friendsData = await listFriends(token);
        setFriends(friendsData);
      } catch {
        // Ignore background refresh errors.
      }
    };

    const handleFriendRemoved = async () => {
      if (!token) {
        return;
      }
      try {
        const friendsData = await listFriends(token);
        setFriends(friendsData);
      } catch {
        // Ignore background refresh errors.
      }
    };

    socket.on("notification:new", handleNotification);
    socket.on("friend:request", handleFriendRequest);
    socket.on("friend:accepted", handleFriendAccepted);
    socket.on("friend:removed", handleFriendRemoved);

    return () => {
      socket.off("notification:new", handleNotification);
      socket.off("friend:request", handleFriendRequest);
      socket.off("friend:accepted", handleFriendAccepted);
      socket.off("friend:removed", handleFriendRemoved);
    };
  }, [token, user?.id]);

  async function loadDashboard() {
    if (!token) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [friendsData, requestData, notificationData, tournamentData] = await Promise.all([
        listFriends(token),
        listFriendRequests(token),
        listNotifications(token),
        listTournaments()
      ]);
      setFriends(friendsData);
      setRequests(requestData);
      setNotifications(notificationData);
      setTournaments(tournamentData);
      const [matchesData, tournamentHistoryData] = await Promise.all([
        listMatchHistory(token),
        listTournamentHistory(token)
      ]);
      setMatchHistory(matchesData);
      setTournamentHistory(tournamentHistoryData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }

  async function handleAccept(requestId: string) {
    if (!token) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await acceptFriendRequest(requestId, token);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to accept request");
    } finally {
      setLoading(false);
    }
  }

  async function handleRemove(friendId: string) {
    if (!token) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await removeFriend(friendId, token);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove friend");
    } finally {
      setLoading(false);
    }
  }

  async function handleSendRequest() {
    if (!token) {
      return;
    }
    if (!friendTargetId) {
      setError("Enter a user ID to send a request.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await sendFriendRequest(friendTargetId, token);
      setFriendTargetId("");
      const requestsData = await listFriendRequests(token);
      setRequests(requestsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send request");
    } finally {
      setLoading(false);
    }
  }

  async function handleMarkRead(notificationId: string) {
    if (!token) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await markNotificationRead(notificationId, token);
      setNotifications((prev) => prev.map((item) => (item._id === notificationId ? { ...item, read: true } : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark notification");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="arena-grid min-h-screen px-6 py-12">
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <RequireAuth>
          <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-[0.4em] text-slate-400">Dashboard</div>
                <h1 className="mt-2 text-3xl font-semibold text-white">Welcome, {user?.username}</h1>
                <p className="mt-2 text-sm text-slate-300">Rank: {user?.rank}</p>
                {error ? <p className="mt-2 text-sm text-neon-pink" role="alert">{error}</p> : null}
              </div>
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" onClick={() => void loadDashboard()} disabled={loading}>
                  {loading ? "Refreshing" : "Refresh"}
                </Button>
                <Button variant="outline" size="sm" onClick={logout}>
                  Logout
                </Button>
              </div>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
              <div className="flex items-center justify-between">
                <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Friends</div>
                <span className="rounded-full border border-white/10 bg-slate-950/70 px-3 py-1 text-[10px] uppercase tracking-[0.3em] text-slate-400">
                  {friends.length}
                </span>
              </div>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                {friends.length === 0 ? (
                  <div>No friends yet.</div>
                ) : (
                  friends.map((friend) => (
                    <div key={friend._id} className="flex items-center justify-between">
                      <div>
                        <div className="text-white">{friend.username}</div>
                        <div className="text-xs text-slate-400">{friend.rank}</div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => void handleRemove(friend._id)} disabled={loading}>
                        Remove
                      </Button>
                    </div>
                  ))
                )}
                <div className="mt-4 space-y-2">
                  <label className="sr-only" htmlFor="friend-request-id">
                    Friend request user ID
                  </label>
                  <input
                    id="friend-request-id"
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-2 text-xs text-slate-200"
                    placeholder="Send request by user ID"
                    value={friendTargetId}
                    onChange={(event) => setFriendTargetId(event.target.value)}
                  />
                  <Button size="sm" variant="outline" onClick={() => void handleSendRequest()} disabled={loading}>
                    Send request
                  </Button>
                  <p className="text-[11px] text-slate-400">Ask a teammate for their user ID from profile or admin.</p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
              <div className="flex items-center justify-between">
                <div className="text-xs uppercase tracking-[0.4em] text-neon-pink">Friend Requests</div>
                <span className="rounded-full border border-white/10 bg-slate-950/70 px-3 py-1 text-[10px] uppercase tracking-[0.3em] text-slate-400">
                  {requests.length}
                </span>
              </div>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                {requests.length === 0 ? (
                  <div>No pending requests.</div>
                ) : (
                  requests.map((request) => (
                    <div key={request._id} className="flex items-center justify-between">
                      <div>
                        <div className="text-white">{request.from.username}</div>
                        <div className="text-xs text-slate-400">{request.from.email}</div>
                      </div>
                      <Button size="sm" onClick={() => void handleAccept(request._id)} disabled={loading}>
                        Accept
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
              <div className="flex items-center justify-between">
                <div className="text-xs uppercase tracking-[0.4em] text-neon-lime">Notifications</div>
                <span className="rounded-full border border-white/10 bg-slate-950/70 px-3 py-1 text-[10px] uppercase tracking-[0.3em] text-slate-400">
                  {notifications.filter((item) => !item.read).length}
                </span>
              </div>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                {notifications.length === 0 ? (
                  <div>No notifications.</div>
                ) : (
                  notifications.map((item) => (
                    <div key={item._id} className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-white">{item.message}</div>
                        <div className="text-xs text-slate-400">{formatRelativeDate(item.createdAt)}</div>
                      </div>
                      {!item.read ? (
                        <Button size="sm" variant="outline" onClick={() => void handleMarkRead(item._id)} disabled={loading}>
                          Mark read
                        </Button>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
            <div className="text-xs uppercase tracking-[0.4em] text-neon-cyan">Tournaments</div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {tournaments.length === 0 ? (
                <div className="text-sm text-slate-300">No tournaments available.</div>
              ) : (
                tournaments.map((tournament) => (
                  <div key={tournament._id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                    <div className="text-sm font-semibold text-white">{tournament.name}</div>
                    <div className="mt-2 text-xs text-slate-400">Mode: {tournament.mode}</div>
                    <div className="mt-1 text-xs text-slate-400">Status: {tournament.status}</div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
              <div className="text-xs uppercase tracking-[0.4em] text-neon-pink">Match History</div>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                {matchHistory.length === 0 ? (
                  <div>No matches yet.</div>
                ) : (
                  matchHistory.map((match) => (
                    <div key={match._id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                      <div className="text-white">
                        {match.teamA?.name} vs {match.teamB?.name}
                      </div>
                      <div className="text-xs text-slate-400">Round {match.round} - {match.status}</div>
                      {match.tournament ? (
                        <div className="text-xs text-slate-400">Tournament: {match.tournament.name}</div>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6">
              <div className="text-xs uppercase tracking-[0.4em] text-neon-lime">Tournament History</div>
              <div className="mt-4 space-y-3 text-sm text-slate-300">
                {tournamentHistory.length === 0 ? (
                  <div>No tournaments joined.</div>
                ) : (
                  tournamentHistory.map((item) => (
                    <div key={item._id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4">
                      <div className="text-white">{item.name}</div>
                      <div className="text-xs text-slate-400">{item.mode} - {item.status}</div>
                      <div className="text-xs text-slate-400">{formatRelativeDate(item.createdAt)}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </RequireAuth>
      </div>
    </main>
  );
}
