import { useEffect, useState, useCallback } from "react";
import { motion } from "motion/react";
import {
  LayoutDashboard,
  Building2,
  BriefcaseBusiness,
  Monitor,
  Users,
  Clock,
  CheckCircle2,
  RefreshCw,
  Plus,
  Trash2,
  Power,
  AlertCircle,
  FileBarChart,
  CircleCheck,
  XCircle,
  Timer,
  Activity,
  LogOut,
} from "lucide-react";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API = `${API_BASE.endsWith("/api") ? API_BASE : `${API_BASE}/api`}/admin`;
const getAuthHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("qflowToken") || ""}`,
});
const readResponse = async (response) => {
  const text = await response.text();

  let parsedData;

  try {
    parsedData = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Invalid server response. Please check backend.");
  }

  if (response.status === 401 || response.status === 403) {
    localStorage.removeItem("qflowToken");
    localStorage.removeItem("qflowRole");
    localStorage.removeItem("qflowUsername");
    window.location.replace("/");
    throw new Error("Session expired. Please login again.");
  }

  if (!response.ok) {
    throw new Error(parsedData.message || parsedData.error || "Request failed");
  }

  return parsedData;
};
const getArray = (data, key) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
};

function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("overview");

  const [overview, setOverview] = useState({});
  const [departments, setDepartments] = useState([]);
  const [services, setServices] = useState([]);
  const [counters, setCounters] = useState([]);
  const [dailyReport, setDailyReport] = useState(null);

  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    name: "",
    description: "",
    department: "",
    dailyTokenLimit: 100,
    counterNumber: "",
    assignedStaff: "",
  });

  const resetForm = () => {
    setForm({
      name: "",
      description: "",
      department: "",
      dailyTokenLimit: 100,
      counterNumber: "",
      assignedStaff: "",
    });
  };

  const showSuccess = (message) => {
    setSuccess(message);
    setTimeout(() => setSuccess(""), 3000);
  };

  // LOAD ADMIN DATA
  const loadData = useCallback(async () => {
    try {
      setError("");

      const endpoints = ["overview", "departments", "services", "counters"];

      const responses = await Promise.all(
        endpoints.map((endpoint) =>
          fetch(`${API}/${endpoint}`, {
            headers: getAuthHeaders(),
          }),
        ),
      );

      const results = await Promise.all(
        responses.map((response) => readResponse(response)),
      );

      const [overviewData, deptData, serviceData, counterData] = results;

      setOverview(overviewData.overview || overviewData.data || overviewData);

      setDepartments(getArray(deptData, "departments"));
      setServices(getArray(serviceData, "services"));
      setCounters(getArray(counterData, "counters"));
    } catch (err) {
      console.error("Admin data loading error:", err);
      setError(err.message || "Unable to load admin data");
    } finally {
      setLoading(false);
    }
  }, []);

  // LOAD DAILY REPORT
  // LOAD DAILY TOKEN REPORT
  const loadDailyReport = useCallback(async () => {
    try {
      setReportLoading(true);

      const response = await fetch(`${API}/daily-report`, {
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error("Unable to load daily report");
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || "Unable to load daily report");
      }

      setDailyReport(result);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setReportLoading(false);
    }
  }, []);

  // INITIAL LOAD
  useEffect(() => {
    const timer = setTimeout(() => {
      if (
        !localStorage.getItem("qflowToken") ||
        localStorage.getItem("qflowRole") !== "admin"
      ) {
        window.location.replace("/");
        return;
      }

      loadData();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadData]);

  // LOAD REPORT WHEN REPORT TAB OPENS
  useEffect(() => {
    if (activeTab !== "reports") return;

    const timer = setTimeout(() => {
      loadDailyReport();
    }, 0);

    return () => clearTimeout(timer);
  }, [activeTab, loadDailyReport]);

  // ADD DEPARTMENT / SERVICE / COUNTER
  const handleAdd = async (e) => {
    e.preventDefault();

    const config = {
      departments: {
        endpoint: "departments",
        payload: {
          name: form.name.trim(),
          description: form.description.trim(),
        },
      },

      services: {
        endpoint: "services",
        payload: {
          name: form.name.trim(),
          department: form.department,
          description: form.description.trim(),
          dailyTokenLimit: Number(form.dailyTokenLimit),
        },
      },

      counters: {
        endpoint: "counters",
        payload: {
          counterNumber: form.counterNumber.trim(),
          department: form.department,
          assignedStaff: form.assignedStaff.trim(),
        },
      },
    };

    const selectedConfig = config[activeTab];

    if (!selectedConfig) return;

    try {
      setSaving(true);
      setError("");

      const response = await fetch(`${API}/${selectedConfig.endpoint}`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(selectedConfig.payload),
      });

      const data = await readResponse(response);

      if (data.success === false) {
        throw new Error(data.message || "Unable to add item");
      }

      resetForm();
      showSuccess(data.message || "Added successfully!");

      await loadData();
    } catch (err) {
      console.error("Add item error:", err);
      setError(err.message || "Unable to add item");
    } finally {
      setSaving(false);
    }
  };

  // ACTIVATE / DEACTIVATE
  const handleToggle = async (type, item) => {
    try {
      setError("");

      const response = await fetch(`${API}/${type}/${item._id}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          isActive: !item.isActive,
        }),
      });

      const data = await readResponse(response);

      if (data.success === false) {
        throw new Error(data.message || "Unable to update status");
      }

      showSuccess("Status updated successfully");
      await loadData();
    } catch (err) {
      console.error("Status update error:", err);
      setError(err.message || "Unable to update status");
    }
  };

  // DELETE ITEM
  const handleDelete = async (type, item) => {
    const itemName = item.name || item.counterNumber || "this item";

    if (!window.confirm(`Are you sure you want to delete ${itemName}?`)) {
      return;
    }

    try {
      setError("");

      const response = await fetch(`${API}/${type}/${item._id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });

      const data = await readResponse(response);

      if (data.success === false) {
        throw new Error(data.message || "Unable to delete item");
      }

      showSuccess("Deleted successfully");
      await loadData();
    } catch (err) {
      console.error("Delete error:", err);
      setError(err.message || "Unable to delete item");
    }
  };

  // REFRESH
  const handleRefresh = async () => {
    await loadData();

    if (activeTab === "reports") {
      await loadDailyReport();
    }
  };

  // LOGOUT
  const handleLogout = () => {
    localStorage.removeItem("qflowToken");
    localStorage.removeItem("qflowRole");
    localStorage.removeItem("qflowUsername");
    window.location.replace("/");
  };

  // NAVIGATION
  const navItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "reports", label: "Daily Reports", icon: FileBarChart },
    { id: "departments", label: "Departments", icon: Building2 },
    { id: "services", label: "Services", icon: BriefcaseBusiness },
    { id: "counters", label: "Counters", icon: Monitor },
  ];

  // OVERVIEW STATISTICS
  const stats = [
    {
      label: "Total Tokens",
      value: overview.totalTokens ?? 0,
      icon: Users,
    },
    {
      label: "Waiting",
      value: overview.waitingTokens ?? 0,
      icon: Clock,
    },
    {
      label: "In Progress",
      value: overview.inProgressTokens ?? 0,
      icon: RefreshCw,
    },
    {
      label: "Completed",
      value: overview.completedTokens ?? 0,
      icon: CheckCircle2,
    },
  ];

  const sectionTitle = {
    departments: "Department Management",
    services: "Service Management",
    counters: "Counter Management",
  };

  // ADD FORM
  const renderForm = () => {
    if (activeTab === "overview" || activeTab === "reports") {
      return null;
    }

    return (
      <form
        onSubmit={handleAdd}
        className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h3 className="mb-5 text-lg font-bold text-slate-800">
          Add New{" "}
          {activeTab === "departments"
            ? "Department"
            : activeTab === "services"
              ? "Service"
              : "Counter"}
        </h3>

        <div className="grid gap-4 md:grid-cols-2">
          {activeTab === "departments" && (
            <>
              <input
                required
                placeholder="Department name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500"
              />

              <input
                placeholder="Description"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500"
              />
            </>
          )}

          {activeTab === "services" && (
            <>
              <input
                required
                placeholder="Service name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500"
              />

              <select
                required
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500"
              >
                <option value="">Select department</option>
                {departments.map((dept) => (
                  <option key={dept._id} value={dept.name}>
                    {dept.name}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min="1"
                required
                placeholder="Daily token limit"
                value={form.dailyTokenLimit}
                onChange={(e) =>
                  setForm({
                    ...form,
                    dailyTokenLimit: e.target.value,
                  })
                }
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500"
              />

              <input
                placeholder="Description"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500"
              />
            </>
          )}

          {activeTab === "counters" && (
            <>
              <input
                required
                placeholder="Counter number (e.g. Counter 1)"
                value={form.counterNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    counterNumber: e.target.value,
                  })
                }
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500"
              />

              <select
                required
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500"
              >
                <option value="">Select department</option>
                {departments.map((dept) => (
                  <option key={dept._id} value={dept.name}>
                    {dept.name}
                  </option>
                ))}
              </select>

              <input
                placeholder="Assigned staff name"
                value={form.assignedStaff}
                onChange={(e) =>
                  setForm({
                    ...form,
                    assignedStaff: e.target.value,
                  })
                }
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal-500 md:col-span-2"
              />
            </>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-5 flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
        >
          <Plus size={18} />
          {saving ? "Adding..." : "Add"}
        </button>
      </form>
    );
  };

  // DISPLAY ITEMS
  const renderItems = () => {
    const items =
      activeTab === "departments"
        ? departments
        : activeTab === "services"
          ? services
          : counters;

    if (items.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          No {activeTab} added yet.
        </div>
      );
    }

    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <div
            key={item._id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-800">
                  {item.name || item.counterNumber}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {item.department || item.description || "QFLOW"}
                </p>
              </div>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  item.isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {item.isActive ? "Active" : "Inactive"}
              </span>
            </div>

            {activeTab === "services" && (
              <p className="mb-4 text-sm text-slate-600">
                Daily token limit: {item.dailyTokenLimit}
              </p>
            )}

            {activeTab === "counters" && (
              <p className="mb-4 text-sm text-slate-600">
                Staff: {item.assignedStaff || "Not assigned"}
              </p>
            )}

            <div className="flex gap-2 border-t border-slate-100 pt-4">
              <button
                onClick={() => handleToggle(activeTab, item)}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              >
                <Power size={15} />
                {item.isActive ? "Deactivate" : "Activate"}
              </button>

              <button
                onClick={() => handleDelete(activeTab, item)}
                className="flex items-center justify-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
              >
                <Trash2 size={15} />
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // DAILY REPORT VIEW
  const renderDailyReport = () => {
    if (reportLoading && !dailyReport) {
      return (
        <div className="py-20 text-center text-slate-500">
          Loading daily report...
        </div>
      );
    }

    if (!dailyReport) {
      return (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileBarChart size={36} className="mx-auto mb-3 text-slate-400" />
          <p className="font-semibold text-slate-700">
            Daily report is not available.
          </p>
          <button
            onClick={loadDailyReport}
            className="mt-4 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Try Again
          </button>
        </div>
      );
    }

    const departmentReports = dailyReport.departmentReports || [];
    const dailyLimit = dailyReport.dailyTokenLimit || 100;

    const statusCards = [
      {
        label: "Waiting",
        value: departmentReports.reduce(
          (sum, item) => sum + (item.waitingTokens || 0),
          0,
        ),
        icon: Clock,
        color: "text-amber-600",
        bg: "bg-amber-50",
      },
      {
        label: "In Progress",
        value: departmentReports.reduce(
          (sum, item) => sum + (item.inProgressTokens || 0),
          0,
        ),
        icon: Activity,
        color: "text-blue-600",
        bg: "bg-blue-50",
      },
      {
        label: "Completed",
        value: departmentReports.reduce(
          (sum, item) => sum + (item.completedTokens || 0),
          0,
        ),
        icon: CircleCheck,
        color: "text-emerald-600",
        bg: "bg-emerald-50",
      },
      {
        label: "Cancelled / Skipped",
        value: departmentReports.reduce(
          (sum, item) =>
            sum + (item.cancelledTokens || 0) + (item.skippedTokens || 0),
          0,
        ),
        icon: XCircle,
        color: "text-red-600",
        bg: "bg-red-50",
      },
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">
              {dailyReport.date} · {dailyReport.timezone}
            </p>
            <h3 className="mt-1 text-lg font-bold">Daily Token Usage Report</h3>
            <p className="mt-1 text-sm text-slate-500">
              Monitor department-wise token generation and daily capacity.
            </p>
          </div>

          <button
            onClick={loadDailyReport}
            disabled={reportLoading}
            className="flex items-center gap-2 rounded-xl bg-[#101D2D] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={reportLoading ? "animate-spin" : ""}
            />
            {reportLoading ? "Refreshing..." : "Refresh Report"}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-2xl bg-[#101D2D] p-6 text-white">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-300">Total Tokens Today</p>
              <Users className="text-[#20B99A]" size={22} />
            </div>
            <h3 className="mt-5 text-4xl font-black">
              {dailyReport.totalTokensToday ?? 0}
            </h3>
            <p className="mt-2 text-xs text-slate-400">
              Across all departments
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Daily Limit / Department</p>
              <Timer className="text-teal-600" size={22} />
            </div>
            <h3 className="mt-5 text-4xl font-black text-slate-800">
              {dailyLimit}
            </h3>
            <p className="mt-2 text-xs text-slate-500">
              Maximum tokens per department
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Departments Monitored</p>
              <Building2 className="text-teal-600" size={22} />
            </div>
            <h3 className="mt-5 text-4xl font-black text-slate-800">
              {dailyReport.totalDepartments ?? departmentReports.length}
            </h3>
            <p className="mt-2 text-xs text-slate-500">Active report entries</p>
          </div>
        </div>

        <div>
          <h3 className="mb-4 text-lg font-bold text-slate-800">
            Token Status Breakdown
          </h3>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statusCards.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">{item.label}</p>
                    <div className={`rounded-xl p-3 ${item.bg} ${item.color}`}>
                      <Icon size={20} />
                    </div>
                  </div>
                  <h3 className="mt-4 text-3xl font-black text-slate-800">
                    {item.value}
                  </h3>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="text-lg font-bold text-slate-800">
            Department-wise Token Usage
          </h3>

          {departmentReports.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
              No department data available.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {departmentReports.map((item) => {
                const limit = item.dailyLimit || dailyLimit;
                const percentage =
                  limit > 0
                    ? Math.min(100, ((item.totalTokens || 0) / limit) * 100)
                    : 0;

                return (
                  <div
                    key={item.department}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-slate-800">
                          {item.department}
                        </h4>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.totalTokens || 0} of {limit} tokens generated
                        </p>
                      </div>

                      <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                        {item.limitReached
                          ? "LIMIT REACHED"
                          : `${item.remainingTokens ?? 0} REMAINING`}
                      </span>
                    </div>

                    <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        style={{ width: `${percentage}%` }}
                        className="h-full rounded-full bg-[#20B99A]"
                      />
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      {[
                        ["Waiting", item.waitingTokens],
                        ["In Progress", item.inProgressTokens],
                        ["Completed", item.completedTokens],
                        ["Cancelled", item.cancelledTokens],
                        ["Skipped", item.skippedTokens],
                        ["Remaining", item.remainingTokens],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-xl bg-slate-50 p-3">
                          <p className="text-xs text-slate-500">{label}</p>
                          <p className="mt-1 text-xl font-bold text-slate-800">
                            {value ?? 0}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <p className="text-center text-xs text-slate-400">
          Daily usage is calculated using India Standard Time (IST).
        </p>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F4F7F8] text-slate-800">
      {/* SIDEBAR */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col bg-[#101D2D] text-white md:flex">
        <div className="border-b border-white/10 px-7 py-7">
          <h1 className="text-3xl font-black tracking-tight">
            Q<span className="text-[#20B99A]">FLOW</span>
          </h1>
          <p className="mt-1 text-xs tracking-[3px] text-slate-400">
            ADMIN CONTROL
          </p>
        </div>

        <nav className="flex-1 space-y-2 px-4 py-7">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  resetForm();
                  setError("");
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${
                  activeTab === item.id
                    ? "bg-[#20B99A] text-[#101D2D]"
                    : "text-slate-300 hover:bg-white/10"
                }`}
              >
                <Icon size={19} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-5">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="rounded-lg bg-[#20B99A] p-2 text-[#101D2D]">
              <Building2 size={20} />
            </div>
            <div>
              <p className="text-sm font-semibold">Administrator</p>
              <p className="text-xs text-slate-400">QFLOW Management</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="mt-4 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="md:ml-64">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/90 px-5 py-5 backdrop-blur-lg md:px-9">
          <div>
            <p className="text-xs font-bold uppercase tracking-[2px] text-teal-600">
              QFLOW / ADMIN
            </p>

            <h2 className="mt-1 text-xl font-bold md:text-2xl">
              {activeTab === "overview"
                ? "Dashboard Overview"
                : activeTab === "reports"
                  ? "Daily Token Reports"
                  : sectionTitle[activeTab]}
            </h2>
          </div>

          <button
            onClick={handleRefresh}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </header>

        <div className="p-5 md:p-9">
          {error && (
            <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
              {success}
            </div>
          )}

          {loading ? (
            <div className="py-20 text-center text-slate-500">
              Loading dashboard...
            </div>
          ) : activeTab === "overview" ? (
            <>
              <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold">System Overview</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Monitor your government office queue activity.
                  </p>
                </div>

                <span
                  className={`rounded-full px-4 py-2 text-xs font-bold ${
                    overview.isQueuePaused
                      ? "bg-amber-100 text-amber-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {overview.isQueuePaused
                    ? "QUEUE PAUSED"
                    : "SYSTEM OPERATIONAL"}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map((stat, index) => {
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
                        <div className="rounded-xl bg-teal-50 p-3 text-teal-600">
                          <Icon size={20} />
                        </div>
                      </div>
                      <h3 className="mt-5 text-3xl font-black">{stat.value}</h3>
                    </motion.div>
                  );
                })}
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {[
                  {
                    label: "Departments",
                    value: overview.departments ?? departments.length,
                    icon: Building2,
                  },
                  {
                    label: "Services",
                    value: overview.services ?? services.length,
                    icon: BriefcaseBusiness,
                  },
                  {
                    label: "Counters",
                    value: overview.counters ?? counters.length,
                    icon: Monitor,
                  },
                ].map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.label}
                      className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <div className="rounded-xl bg-[#101D2D] p-3 text-[#20B99A]">
                        <Icon size={22} />
                      </div>
                      <div>
                        <p className="text-sm text-slate-500">{item.label}</p>
                        <p className="text-2xl font-bold">{item.value}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
                <h3 className="mb-4 font-bold">Queue Summary</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-slate-500">Cancelled Tokens</p>
                    <p className="mt-1 text-2xl font-bold">
                      {overview.cancelledTokens ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Queue Status</p>
                    <p className="mt-1 text-lg font-bold">
                      {overview.isQueuePaused ? "Paused" : "Active"}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : activeTab === "reports" ? (
            renderDailyReport()
          ) : (
            <>
              <div className="mb-6">
                <h3 className="text-lg font-bold">{sectionTitle[activeTab]}</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Create and manage your {activeTab}.
                </p>
              </div>

              {renderForm()}
              {renderItems()}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
