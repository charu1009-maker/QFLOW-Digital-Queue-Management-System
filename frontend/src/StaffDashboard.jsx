import { useEffect, useState, useCallback } from "react";
import { motion } from "motion/react";
import {
  LayoutDashboard,
  Users,
  Clock3,
  CheckCircle2,
  RefreshCw,
  Search,
  Bell,
  ArrowUpRight,
  Play,
  Check,
  SkipForward,
  Building2,
  Activity,
  Menu,
  X,
  Pause,
  PlayCircle,
  LogOut,
} from "lucide-react";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_URL = `${
  API_BASE.endsWith("/api") ? API_BASE : `${API_BASE}/api`
}/tokens`;

const getAuthHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("qflowToken") || ""}`,
});

export default function StaffDashboard() {
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [updatingId, setUpdatingId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedCounter, setSelectedCounter] = useState("Counter 1");
  const [isQueuePaused, setIsQueuePaused] = useState(false);
  const [queueActionLoading, setQueueActionLoading] = useState(false);

  // Handle expired or invalid login
  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem("qflowToken");
    localStorage.removeItem("qflowRole");
    localStorage.removeItem("qflowUsername");
    window.location.replace("/");
  }, []);

  // Fetch queue data
  const fetchQueue = useCallback(async () => {
    if (
      !localStorage.getItem("qflowToken") ||
      localStorage.getItem("qflowRole") !== "staff"
    ) {
      handleUnauthorized();
      return;
    }

    try {
      setError("");

      const response = await fetch(`${API_URL}/staff/queue`, {
        method: "GET",
        headers: getAuthHeaders(),
      });

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch queue");
      }

      setTokens(data.tokens || data.queue || []);
    } catch (err) {
      console.error("Queue loading error:", err);
      setError(err.message || "Unable to load queue");
    } finally {
      setLoading(false);
    }
  }, [handleUnauthorized]);

  // Check staff login and auto-refresh every 10 seconds
  useEffect(() => {
    if (
      !localStorage.getItem("qflowToken") ||
      localStorage.getItem("qflowRole") !== "staff"
    ) {
      window.location.replace("/");
      return undefined;
    }

    const timeoutId = setTimeout(() => {
      fetchQueue();
    }, 0);

    const intervalId = setInterval(() => {
      fetchQueue();
    }, 10000);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [fetchQueue]);

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("qflowToken");
    localStorage.removeItem("qflowRole");
    localStorage.removeItem("qflowUsername");
    window.location.replace("/");
  };

  // Pause or resume queue
  const toggleQueue = async () => {
    try {
      setQueueActionLoading(true);
      setError("");

      const action = isQueuePaused ? "resume" : "pause";

      const response = await fetch(`${API_URL}/staff/queue/${action}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
      });

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Queue action failed");
      }

      setIsQueuePaused(data.queue?.isPaused ?? !isQueuePaused);
      await fetchQueue();
    } catch (err) {
      setError(err.message || "Unable to update queue");
    } finally {
      setQueueActionLoading(false);
    }
  };

  // Update token status
  const updateStatus = async (id, status, counterNumber = selectedCounter) => {
    try {
      setUpdatingId(id);
      setError("");

      const response = await fetch(`${API_URL}/staff/${id}/status`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          status,
          counterNumber,
        }),
      });

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Status update failed");
      }

      await fetchQueue();
    } catch (err) {
      setError(err.message || "Status update failed");
    } finally {
      setUpdatingId(null);
    }
  };

  // Queue statistics
  const waitingCount = tokens.filter(
    (token) => token.status === "Waiting",
  ).length;

  const progressCount = tokens.filter(
    (token) => token.status === "In Progress",
  ).length;

  const completedCount = tokens.filter(
    (token) => token.status === "Completed",
  ).length;

  // Department filter options
  const departments = [
    "All",
    ...new Set(tokens.map((token) => token.department).filter(Boolean)),
  ];

  // Search and filter
  const filteredTokens = tokens.filter((token) => {
    const matchesSearch =
      token.tokenNumber?.toLowerCase().includes(search.toLowerCase()) ||
      token.citizenName?.toLowerCase().includes(search.toLowerCase());

    const matchesDepartment =
      departmentFilter === "All" || token.department === departmentFilter;

    const matchesStatus =
      statusFilter === "All" || token.status === statusFilter;

    return matchesSearch && matchesDepartment && matchesStatus;
  });

  // Next waiting token
  const nextToken = tokens.find((token) => token.status === "Waiting");

  const formatTime = (date) => {
    if (!date) return "--";

    return new Date(date).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusStyle = (status) => {
    const styles = {
      Waiting: "bg-amber-50 text-amber-700 border-amber-200",
      "In Progress": "bg-blue-50 text-blue-700 border-blue-200",
      Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
      Skipped: "bg-gray-100 text-gray-600 border-gray-200",
      Cancelled: "bg-red-50 text-red-700 border-red-200",
    };

    return styles[status] || styles.Waiting;
  };

  return (
    <div className="min-h-screen bg-[#F4F7F8] text-[#172B3A]">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#101D2D] text-white transition-transform duration-300 lg:static lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/10 px-7 py-7">
            <div>
              <h1 className="text-2xl font-bold tracking-[0.18em]">
                QFLOW<span className="text-[#20B99A]">.</span>
              </h1>
              <p className="mt-1 text-[10px] tracking-[0.25em] text-slate-400">
                STAFF PORTAL
              </p>
            </div>

            <button onClick={() => setSidebarOpen(false)} className="lg:hidden">
              <X size={20} />
            </button>
          </div>

          <div className="px-5 py-7">
            <p className="mb-4 px-3 text-[10px] font-semibold tracking-[0.2em] text-slate-500">
              WORKSPACE
            </p>

            <div className="flex items-center gap-3 rounded-xl bg-[#20B99A]/15 px-4 py-3 text-[#36D6B4]">
              <LayoutDashboard size={18} />
              <span className="text-sm font-medium">Overview</span>
            </div>

            <div className="mt-2 flex items-center gap-3 rounded-xl px-4 py-3 text-slate-400">
              <Users size={18} />
              <span className="text-sm">Token Management</span>
            </div>

            <div className="mt-2 flex items-center gap-3 rounded-xl px-4 py-3 text-slate-400">
              <Building2 size={18} />
              <span className="text-sm">Departments</span>
            </div>

            <div className="mt-2 flex items-center gap-3 rounded-xl px-4 py-3 text-slate-400">
              <Activity size={18} />
              <span className="text-sm">Queue Activity</span>
            </div>
          </div>

          <div className="mt-auto p-5">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#20B99A]/20 text-[#36D6B4]">
                <Building2 size={18} />
              </div>
              <p className="text-sm font-semibold">Government Office</p>
              <p className="mt-1 text-xs text-slate-400">
                Digital Queue System
              </p>
            </div>
          </div>
        </aside>

        {/* Mobile overlay */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          />
        )}

        {/* Main Content */}
        <main className="min-w-0 flex-1">
          {/* Header */}
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-5 py-4 backdrop-blur-xl sm:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg p-2 hover:bg-slate-100 lg:hidden"
              >
                <Menu size={21} />
              </button>

              <div>
                <p className="text-xs text-slate-500">QFLOW / Staff Portal</p>
                <h2 className="mt-1 text-lg font-bold sm:text-xl">
                  Dashboard Overview
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={fetchQueue}
                className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50"
              >
                <RefreshCw size={16} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                className="relative rounded-xl border border-slate-200 p-2.5"
                aria-label="Notifications"
              >
                <Bell size={18} />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#20B99A]" />
              </button>

              <div className="hidden h-10 w-10 items-center justify-center rounded-full bg-[#DDF5EE] font-bold text-[#138A70] sm:flex">
                S
              </div>

              <button
                onClick={handleLogout}
                title="Logout"
                className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-100"
              >
                <LogOut size={17} />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </header>

          <div className="mx-auto max-w-[1500px] space-y-7 p-5 sm:p-8">
            {/* Welcome */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
            >
              <div>
                <p className="text-sm font-semibold text-[#20A98D]">
                  STAFF DASHBOARD
                </p>
                <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                  Good evening, Staff.
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                  Here's what's happening with your queue today.
                </p>
              </div>

              <div
                className={`flex items-center gap-2 self-start rounded-full border px-4 py-2 text-xs font-semibold md:self-auto ${
                  isQueuePaused
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isQueuePaused
                      ? "bg-amber-500"
                      : "animate-pulse bg-emerald-500"
                  }`}
                />
                {isQueuePaused ? "QUEUE PAUSED" : "SYSTEM OPERATIONAL"}
              </div>
            </motion.div>

            {/* Error */}
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Queue Pause / Resume Control */}
            <div
              className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${
                isQueuePaused
                  ? "border-amber-200 bg-amber-50"
                  : "border-emerald-200 bg-emerald-50"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {isQueuePaused ? (
                    <Pause className="text-amber-600" size={21} />
                  ) : (
                    <Activity className="text-emerald-600" size={21} />
                  )}

                  <h3 className="font-bold">
                    {isQueuePaused
                      ? "Queue is temporarily paused"
                      : "Queue is active"}
                  </h3>
                </div>

                <p className="mt-2 text-sm text-slate-600">
                  {isQueuePaused
                    ? "New tokens cannot be called until the queue is resumed."
                    : "Staff can call and serve the next waiting token."}
                </p>
              </div>

              <button
                onClick={toggleQueue}
                disabled={queueActionLoading || loading}
                className={`flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isQueuePaused
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-amber-500 hover:bg-amber-600"
                }`}
              >
                {isQueuePaused ? <PlayCircle size={18} /> : <Pause size={18} />}

                {queueActionLoading
                  ? "Please wait..."
                  : isQueuePaused
                    ? "Resume Queue"
                    : "Pause Queue"}
              </button>
            </div>

            {/* Statistics */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Total Tokens",
                  value: tokens.length,
                  icon: Users,
                  color: "bg-blue-50 text-blue-600",
                  note: "All registered tokens",
                },
                {
                  label: "Waiting",
                  value: waitingCount,
                  icon: Clock3,
                  color: "bg-amber-50 text-amber-600",
                  note: "Awaiting service",
                },
                {
                  label: "In Progress",
                  value: progressCount,
                  icon: Activity,
                  color: "bg-violet-50 text-violet-600",
                  note: "Currently serving",
                },
                {
                  label: "Completed",
                  value: completedCount,
                  icon: CheckCircle2,
                  color: "bg-emerald-50 text-emerald-600",
                  note: "Successfully served",
                },
              ].map((stat, index) => {
                const Icon = stat.icon;

                return (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.08 }}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-slate-500">
                        {stat.label}
                      </p>
                      <div className={`rounded-xl p-3 ${stat.color}`}>
                        <Icon size={20} />
                      </div>
                    </div>

                    <h3 className="mt-5 text-3xl font-bold">
                      {loading ? "—" : stat.value}
                    </h3>
                    <p className="mt-2 text-xs text-slate-400">{stat.note}</p>
                  </motion.div>
                );
              })}
            </div>

            {/* Queue Highlight */}
            <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
              {/* Next Customer */}
              <div className="relative overflow-hidden rounded-2xl bg-[#101D2D] p-6 text-white sm:p-8">
                <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-[#20B99A]/10 blur-3xl" />

                <div className="relative">
                  <div className="flex items-center gap-2 text-sm text-[#55D8B9]">
                    <Activity size={17} />
                    NEXT CUSTOMER
                  </div>

                  {nextToken ? (
                    <>
                      <p className="mt-6 text-sm text-slate-400">
                        Ready to be called
                      </p>
                      <h2 className="mt-2 text-4xl font-bold tracking-wider sm:text-5xl">
                        {nextToken.tokenNumber}
                      </h2>

                      <div className="mt-5 space-y-2 text-sm text-slate-300">
                        <p>Citizen: {nextToken.citizenName}</p>
                        <p>Department: {nextToken.department}</p>
                        <p>Service: {nextToken.serviceType}</p>
                      </div>

                      <div className="mt-6">
                        <label className="mb-2 block text-xs font-semibold text-slate-400">
                          SELECT SERVICE COUNTER
                        </label>

                        <select
                          value={selectedCounter}
                          onChange={(e) => setSelectedCounter(e.target.value)}
                          className="w-full max-w-xs rounded-xl border border-white/20 bg-[#1B3045] px-4 py-3 text-sm text-white outline-none focus:border-[#20B99A]"
                        >
                          <option value="Counter 1">Counter 1</option>
                          <option value="Counter 2">Counter 2</option>
                          <option value="Counter 3">Counter 3</option>
                        </select>
                      </div>

                      <button
                        disabled={updatingId === nextToken._id || isQueuePaused}
                        onClick={() =>
                          updateStatus(
                            nextToken._id,
                            "In Progress",
                            selectedCounter,
                          )
                        }
                        className="mt-7 flex items-center gap-2 rounded-xl bg-[#20B99A] px-5 py-3 text-sm font-bold text-[#09251F] transition hover:bg-[#38D6B2] disabled:opacity-50"
                      >
                        <Play size={17} fill="currentColor" />
                        {isQueuePaused ? "Queue Paused" : "Call Next Token"}
                      </button>
                    </>
                  ) : (
                    <div className="mt-8">
                      <h2 className="text-2xl font-bold">No tokens waiting</h2>
                      <p className="mt-2 text-sm text-slate-400">
                        New tokens will appear here.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Queue Summary */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">Queue Summary</h3>
                  <ArrowUpRight size={18} className="text-slate-400" />
                </div>

                <div className="mt-7 space-y-6">
                  {[
                    {
                      label: "Waiting",
                      value: waitingCount,
                      color: "bg-amber-400",
                    },
                    {
                      label: "In Progress",
                      value: progressCount,
                      color: "bg-blue-500",
                    },
                    {
                      label: "Completed",
                      value: completedCount,
                      color: "bg-emerald-500",
                    },
                  ].map((item) => (
                    <div key={item.label}>
                      <div className="mb-2 flex justify-between text-sm">
                        <span className="text-slate-500">{item.label}</span>
                        <span className="font-bold">{item.value}</span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${item.color}`}
                          style={{
                            width: `${
                              tokens.length
                                ? (item.value / tokens.length) * 100
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-7 rounded-xl bg-[#F2F8F6] p-4">
                  <p className="text-xs text-slate-500">
                    Average wait estimate
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[#168D73]">
                    {waitingCount * 10} min
                  </p>
                </div>
              </div>
            </div>

            {/* Token Management */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:p-6">
                <div>
                  <h2 className="text-lg font-bold">Token Management</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Monitor and manage citizen queue requests.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs text-emerald-700">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  Auto refresh: 10 seconds
                </div>
              </div>

              {/* Filters */}
              <div className="grid gap-3 border-b border-slate-100 p-5 md:grid-cols-3">
                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search token or citizen..."
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-[#20B99A]"
                  />
                </div>

                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#20B99A]"
                >
                  {departments.map((department) => (
                    <option key={department} value={department}>
                      {department === "All" ? "All Departments" : department}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#20B99A]"
                >
                  {[
                    "All",
                    "Waiting",
                    "In Progress",
                    "Completed",
                    "Skipped",
                    "Cancelled",
                  ].map((status) => (
                    <option key={status} value={status}>
                      {status === "All" ? "All Statuses" : status}
                    </option>
                  ))}
                </select>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left">
                  <thead className="bg-[#F8FAFB] text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Token</th>
                      <th className="px-6 py-4 font-semibold">Citizen</th>
                      <th className="px-6 py-4 font-semibold">Department</th>
                      <th className="px-6 py-4 font-semibold">Service</th>
                      <th className="px-6 py-4 font-semibold">Time</th>
                      <th className="px-6 py-4 font-semibold">Status</th>
                      <th className="px-6 py-4 font-semibold">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td
                          colSpan="7"
                          className="px-6 py-12 text-center text-sm text-slate-400"
                        >
                          Loading queue...
                        </td>
                      </tr>
                    ) : filteredTokens.length === 0 ? (
                      <tr>
                        <td
                          colSpan="7"
                          className="px-6 py-12 text-center text-sm text-slate-400"
                        >
                          No matching tokens found.
                        </td>
                      </tr>
                    ) : (
                      filteredTokens.map((token) => (
                        <tr
                          key={token._id}
                          className="transition hover:bg-slate-50"
                        >
                          <td className="px-6 py-4">
                            <span className="font-bold text-[#168D73]">
                              {token.tokenNumber}
                            </span>
                          </td>

                          <td className="px-6 py-4">
                            <p className="text-sm font-semibold">
                              {token.citizenName}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {token.mobileNumber}
                            </p>
                          </td>

                          <td className="px-6 py-4 text-sm text-slate-600">
                            {token.department}
                          </td>

                          <td className="px-6 py-4 text-sm text-slate-600">
                            {token.serviceType}
                          </td>

                          <td className="px-6 py-4 text-sm text-slate-500">
                            {formatTime(token.createdAt)}
                          </td>

                          <td className="px-6 py-4">
                            <span
                              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold ${getStatusStyle(
                                token.status,
                              )}`}
                            >
                              {token.status}
                            </span>
                          </td>

                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              {token.status === "Waiting" && (
                                <>
                                  <button
                                    disabled={
                                      updatingId === token._id || isQueuePaused
                                    }
                                    onClick={() =>
                                      updateStatus(
                                        token._id,
                                        "In Progress",
                                        selectedCounter,
                                      )
                                    }
                                    title={
                                      isQueuePaused
                                        ? "Resume queue before calling"
                                        : "Call token"
                                    }
                                    className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100 disabled:opacity-40"
                                  >
                                    <Play size={15} />
                                  </button>

                                  <button
                                    disabled={updatingId === token._id}
                                    onClick={() =>
                                      updateStatus(token._id, "Skipped")
                                    }
                                    title="Skip token"
                                    className="rounded-lg bg-amber-50 p-2 text-amber-600 hover:bg-amber-100 disabled:opacity-50"
                                  >
                                    <SkipForward size={16} />
                                  </button>
                                </>
                              )}

                              {token.status === "In Progress" && (
                                <button
                                  disabled={updatingId === token._id}
                                  onClick={() =>
                                    updateStatus(token._id, "Completed")
                                  }
                                  title="Complete token"
                                  className="rounded-lg bg-emerald-50 p-2 text-emerald-600 hover:bg-emerald-100 disabled:opacity-50"
                                >
                                  <Check size={16} />
                                </button>
                              )}

                              {["Completed", "Skipped", "Cancelled"].includes(
                                token.status,
                              ) && (
                                <span className="text-xs text-slate-400">
                                  No actions
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col justify-between gap-2 border-t border-slate-100 px-6 py-4 text-xs text-slate-400 sm:flex-row">
                <span>
                  Showing {filteredTokens.length} of {tokens.length} tokens
                </span>
                <span>QFLOW Digital Queue Management</span>
              </div>
            </section>

            <footer className="pb-4 text-center text-xs text-slate-400">
              © 2026 QFLOW. Government Queue Management System.
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
