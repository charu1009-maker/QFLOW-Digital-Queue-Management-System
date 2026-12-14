import { useState, useEffect } from "react";
import StaffDashboard from "./StaffDashboard";
import AdminDashboard from "./AdminDashboard";
import { motion, AnimatePresence } from "motion/react";
import {
  generateToken,
  trackToken as fetchTokenDetails,
  cancelToken,
} from "./services/api";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  Ticket,
  Clock3,
  ShieldCheck,
  Building2,
  FileText,
  CarFront,
  Users,
  CheckCircle2,
  ChevronRight,
  Activity,
  Search,
  Smartphone,
  Zap,
} from "lucide-react";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const API_URL = API_BASE.endsWith("/api") ? API_BASE : `${API_BASE}/api`;

const services = [
  {
    number: "01",
    title: "Revenue Services",
    description:
      "Property tax, income certificates and other revenue-related services.",
    icon: Building2,
    tag: "MOST POPULAR",
  },
  {
    number: "02",
    title: "Document Services",
    description:
      "Apply for certificates, document verification and official records.",
    icon: FileText,
    tag: "EASY ACCESS",
  },
  {
    number: "03",
    title: "Transport Services",
    description:
      "Vehicle registration, licensing and transport department services.",
    icon: CarFront,
    tag: "QUICK BOOKING",
  },
  {
    number: "04",
    title: "Public Assistance",
    description:
      "Access citizen support and other government assistance services.",
    icon: Users,
    tag: "CITIZEN CARE",
  },
];

const steps = [
  {
    number: "01",
    title: "Choose your service",
    description: "Find your government office and select the service you need.",
    icon: Search,
  },
  {
    number: "02",
    title: "Get your digital token",
    description: "Book a token online and receive your unique queue number.",
    icon: Ticket,
  },
  {
    number: "03",
    title: "Track your position",
    description: "Follow your live queue status and estimated waiting time.",
    icon: Activity,
  },
  {
    number: "04",
    title: "Visit at the right time",
    description:
      "Arrive when your turn approaches and avoid unnecessary waiting.",
    icon: CheckCircle2,
  },
];

const getList = (payload, key) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.[key])) return payload[key];
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.[key])) return payload.data[key];
  return [];
};

function HomePage({ onOpenLogin }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const [trackToken, setTrackToken] = useState("");
  const [trackResult, setTrackResult] = useState(null);
  const [trackError, setTrackError] = useState("");
  const [trackLoading, setTrackLoading] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelMessage, setCancelMessage] = useState("");

  const [citizenData, setCitizenData] = useState({
    citizenName: "",
    mobileNumber: "",
    email: "",
    department: "",
    serviceType: "",
  });

  const [generatedToken, setGeneratedToken] = useState(null);
  const [generateError, setGenerateError] = useState("");
  const [generateLoading, setGenerateLoading] = useState(false);

  const [departmentList, setDepartmentList] = useState([]);
  const [serviceList, setServiceList] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadCatalog = async () => {
      try {
        setCatalogLoading(true);
        setCatalogError("");

        const [departmentResponse, serviceResponse] = await Promise.all([
          fetch(`${API_URL}/admin/departments`),
          fetch(`${API_URL}/admin/services`),
        ]);

        if (!departmentResponse.ok || !serviceResponse.ok) {
          throw new Error(
            "Could not load departments and services. Please refresh the page.",
          );
        }

        const departmentPayload = await departmentResponse.json();
        const servicePayload = await serviceResponse.json();

        const departments = getList(departmentPayload, "departments").filter(
          (item) => item && item.name && item.isActive !== false,
        );

        const availableServices = getList(servicePayload, "services").filter(
          (item) =>
            item && item.name && item.department && item.isActive !== false,
        );

        if (!isMounted) return;

        setDepartmentList(departments);
        setServiceList(availableServices);

        setCitizenData((current) => ({
          ...current,
          department: departments.some(
            (item) => item.name === current.department,
          )
            ? current.department
            : departments[0]?.name || "",
          serviceType: "",
        }));
      } catch (error) {
        console.error("QFLOW catalog loading error:", error);

        if (isMounted) {
          setCatalogError(
            error.message || "Unable to load departments and services.",
          );
        }
      } finally {
        if (isMounted) {
          setCatalogLoading(false);
        }
      }
    };

    loadCatalog();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredServices = serviceList.filter(
    (item) => item.department === citizenData.department,
  );

  const scrollToServices = () => {
    document.getElementById("book")?.scrollIntoView({
      behavior: "smooth",
    });
    setMenuOpen(false);
  };

  const handleTrack = async (event) => {
    event.preventDefault();

    if (!trackToken.trim()) {
      setTrackError("Please enter your token number.");
      setTrackResult(null);
      return;
    }

    try {
      setTrackLoading(true);
      setTrackError("");
      setCancelMessage("");
      setTrackResult(null);

      const data = await fetchTokenDetails(trackToken.trim());

      if (!data?.token) {
        throw new Error("Token details were not found.");
      }

      setTrackResult(data.token);
    } catch (error) {
      setTrackError(error.message || "Unable to track token.");
    } finally {
      setTrackLoading(false);
    }
  };

  const handleCancelToken = async () => {
    if (!trackResult?.tokenNumber || trackResult.status !== "Waiting") {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to cancel this token?",
    );

    if (!confirmed) return;

    try {
      setCancelLoading(true);
      setCancelMessage("");
      setTrackError("");

      const data = await cancelToken(trackResult.tokenNumber);

      if (data?.token) {
        setTrackResult(data.token);
      }

      setCancelMessage(data?.message || "Token cancelled successfully!");
    } catch (error) {
      setCancelMessage(error.message || "Unable to cancel token.");
    } finally {
      setCancelLoading(false);
    }
  };

  useEffect(() => {
    if (!trackResult?.tokenNumber) return;

    let isMounted = true;

    const refreshToken = async () => {
      try {
        const data = await fetchTokenDetails(trackResult.tokenNumber);

        if (isMounted && data?.token) {
          setTrackResult(data.token);
          setTrackError("");
        }
      } catch (error) {
        console.error("Live tracking refresh failed:", error);
      }
    };

    const intervalId = setInterval(refreshToken, 10000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [trackResult?.tokenNumber]);

  const handleGenerateToken = async (event) => {
    event.preventDefault();

    if (
      !citizenData.citizenName.trim() ||
      !citizenData.mobileNumber.trim() ||
      !citizenData.email.trim() ||
      !citizenData.department ||
      !citizenData.serviceType
    ) {
      setGenerateError("Please fill in all the required fields.");
      setGeneratedToken(null);
      return;
    }

    if (!/^[0-9]{10}$/.test(citizenData.mobileNumber)) {
      setGenerateError("Please enter a valid 10-digit mobile number.");
      setGeneratedToken(null);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(citizenData.email.trim())) {
      setGenerateError("Please enter a valid email address.");
      setGeneratedToken(null);
      return;
    }

    try {
      setGenerateLoading(true);
      setGenerateError("");
      setGeneratedToken(null);

      const data = await generateToken({
        ...citizenData,
        citizenName: citizenData.citizenName.trim(),
        mobileNumber: citizenData.mobileNumber.trim(),
        email: citizenData.email.trim().toLowerCase(),
      });

      if (!data?.token) {
        throw new Error("Invalid response from token generation.");
      }

      setGeneratedToken(data.token);

      setCitizenData({
        citizenName: "",
        mobileNumber: "",
        email: "",
        department: departmentList[0]?.name || "",
        serviceType: "",
      });
    } catch (error) {
      setGenerateError(error.message || "Token generation failed.");
    } finally {
      setGenerateLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#132337]">
      {/* NAVIGATION */}
      <header className="fixed top-0 left-0 z-50 w-full border-b border-white/10 bg-[#101D2D]/95 text-white backdrop-blur-xl">
        <nav className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 md:px-10 lg:px-16">
          <a href="#home" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20B99A] text-[#082A24]">
              <Ticket size={22} strokeWidth={2.5} />
            </div>

            <div>
              <h1 className="text-xl font-extrabold tracking-[0.12em]">
                QFLOW<span className="text-[#20B99A]">.</span>
              </h1>
              <p className="text-[9px] tracking-[0.2em] text-slate-400">
                SMART PUBLIC SERVICE
              </p>
            </div>
          </a>

          <div className="hidden items-center gap-7 md:flex">
            <a href="#home" className="nav-link">
              Home
            </a>
            <a href="#services" className="nav-link">
              Services
            </a>
            <a href="#how-it-works" className="nav-link">
              How it works
            </a>
            <a href="#about" className="nav-link">
              About
            </a>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <a
              href="#track"
              className="rounded-full px-4 py-3 text-sm font-medium text-white transition hover:text-[#20B99A]"
            >
              Track token
            </a>

            <button
              onClick={scrollToServices}
              className="rounded-full bg-[#20B99A] px-5 py-3 text-sm font-bold text-[#092B25] transition hover:-translate-y-1 hover:bg-[#43D6B6]"
            >
              Book a token
              <ArrowUpRight className="ml-1 inline" size={16} />
            </button>

            <button
              onClick={() => onOpenLogin("staff")}
              className="rounded-full border border-white/25 px-4 py-3 text-sm font-semibold text-white transition hover:border-[#20B99A] hover:text-[#20B99A]"
            >
              Staff Login
            </button>

            <button
              onClick={() => onOpenLogin("admin")}
              className="rounded-full bg-[#20B99A] px-4 py-3 text-sm font-bold text-[#092B25] transition hover:bg-[#43D6B6]"
            >
              Admin Login
            </button>
          </div>

          <button
            className="md:hidden"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X size={25} /> : <Menu size={25} />}
          </button>
        </nav>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-white/10 bg-[#101D2D] md:hidden"
            >
              <div className="flex flex-col gap-5 px-6 py-6">
                <a onClick={() => setMenuOpen(false)} href="#home">
                  Home
                </a>
                <a onClick={() => setMenuOpen(false)} href="#services">
                  Services
                </a>
                <a onClick={() => setMenuOpen(false)} href="#how-it-works">
                  How it works
                </a>
                <a onClick={() => setMenuOpen(false)} href="#about">
                  About
                </a>
                <a onClick={() => setMenuOpen(false)} href="#track">
                  Track token
                </a>

                <button
                  onClick={scrollToServices}
                  className="rounded-full bg-[#20B99A] px-5 py-3 font-bold text-[#092B25]"
                >
                  Book a token
                </button>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenLogin("staff");
                  }}
                  className="rounded-full border border-white/25 px-5 py-3 text-left font-semibold text-white hover:border-[#20B99A] hover:text-[#20B99A]"
                >
                  Staff Login
                </button>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenLogin("admin");
                  }}
                  className="rounded-full bg-[#20B99A] px-5 py-3 text-left font-bold text-[#092B25]"
                >
                  Admin Login
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* HERO SECTION */}
        <section
          id="home"
          className="relative flex min-h-[760px] items-center overflow-hidden bg-[#101D2D] pb-20 pt-36 text-white md:min-h-[790px] md:pt-28"
        >
          <div className="hero-glow absolute -right-40 top-10 h-[550px] w-[550px] rounded-full bg-[#16B99A]/10 blur-[120px]" />
          <div className="absolute -left-40 bottom-0 h-[350px] w-[350px] rounded-full bg-blue-500/10 blur-[100px]" />

          <div className="relative mx-auto grid w-full max-w-[1440px] items-center gap-16 px-5 md:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:px-16">
            <motion.div
              initial={{ opacity: 0, y: 35 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
            >
              <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-[#20B99A]/30 bg-[#20B99A]/10 px-4 py-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#20B99A]" />
                <span className="text-[11px] font-semibold tracking-[0.17em] text-[#65E5C8]">
                  A SMARTER WAY TO ACCESS PUBLIC SERVICES
                </span>
              </div>

              <h2 className="max-w-3xl text-5xl font-semibold leading-[1.1] tracking-[-0.055em] sm:text-6xl lg:text-[76px]">
                Your time matters.
                <span className="mt-2 block text-[#20B99A]">
                  Waiting doesn't.
                </span>
              </h2>

              <p className="mt-8 max-w-xl text-base leading-8 text-slate-300 md:text-lg">
                Government services, made simpler. Book your digital token,
                follow your queue in real time, and spend less time waiting.
              </p>

              <div className="mt-10 flex flex-col gap-4 sm:flex-row">
                <button
                  onClick={scrollToServices}
                  className="group rounded-full bg-[#20B99A] px-8 py-4 font-bold text-[#082A24] transition duration-300 hover:-translate-y-1 hover:bg-[#51DDBF]"
                >
                  Get your token
                  <ArrowRight
                    className="ml-3 inline transition group-hover:translate-x-1"
                    size={18}
                  />
                </button>

                <a
                  href="#track"
                  className="rounded-full border border-white/20 px-8 py-4 text-center font-medium text-white transition hover:border-[#20B99A] hover:text-[#20B99A]"
                >
                  Track my queue
                </a>
              </div>

              <div className="mt-14 flex flex-wrap gap-8 border-t border-white/10 pt-8">
                <div>
                  <h3 className="text-3xl font-bold">24/7</h3>
                  <p className="mt-1 text-xs text-slate-400">Online access</p>
                </div>
                <div>
                  <h3 className="text-3xl font-bold">Real-time</h3>
                  <p className="mt-1 text-xs text-slate-400">Queue updates</p>
                </div>
                <div>
                  <h3 className="text-3xl font-bold">Zero</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Unnecessary visits
                  </p>
                </div>
              </div>
            </motion.div>

            {/* QUEUE PREVIEW CARD */}
            <motion.div
              initial={{ opacity: 0, x: 45, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.2 }}
              className="relative"
            >
              <div className="absolute -inset-5 rounded-[35px] bg-[#20B99A]/10 blur-2xl" />

              <div className="relative rounded-[28px] border border-white/10 bg-[#1A2B3F]/90 p-6 shadow-2xl backdrop-blur-xl md:p-8">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold tracking-[0.15em] text-slate-400">
                      QUEUE OVERVIEW
                    </p>
                    <h3 className="mt-2 text-xl font-bold">
                      Your service status
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 rounded-full bg-[#20B99A]/10 px-3 py-2 text-xs font-semibold text-[#55DCC0]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#20B99A]" />
                    Live preview
                  </div>
                </div>

                <div className="mt-8 rounded-2xl bg-[#101D2D] p-6">
                  <p className="text-xs text-slate-400">SAMPLE TOKEN NUMBER</p>
                  <div className="mt-2 flex items-end justify-between">
                    <h4 className="text-4xl font-extrabold tracking-tight text-white md:text-5xl">
                      GOV-024
                    </h4>
                    <span className="rounded-full bg-[#20B99A]/15 px-3 py-1 text-xs font-bold text-[#54DCC0]">
                      Confirmed
                    </span>
                  </div>

                  <div className="mt-7 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#20354A] p-4">
                      <Clock3 className="text-[#20B99A]" size={20} />
                      <p className="mt-3 text-2xl font-bold">18 min</p>
                      <p className="mt-1 text-xs text-slate-400">
                        Estimated wait
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#20354A] p-4">
                      <Users className="text-[#20B99A]" size={20} />
                      <p className="mt-3 text-2xl font-bold">04</p>
                      <p className="mt-1 text-xs text-slate-400">
                        People ahead
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-7">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">Queue progress</span>
                    <span className="text-[#55DCC0]">Sample: 68%</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#33465A]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: "68%" }}
                      transition={{ duration: 1.5, delay: 0.8 }}
                      className="h-full rounded-full bg-[#20B99A]"
                    />
                  </div>
                </div>

                <div className="mt-7 flex items-center gap-3 border-t border-white/10 pt-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20B99A]/10 text-[#20B99A]">
                    <ShieldCheck size={21} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">
                      Secure digital booking
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Your information stays protected.
                    </p>
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-7 -left-5 hidden items-center gap-3 rounded-2xl border border-white/10 bg-[#253B50] p-4 shadow-xl sm:flex">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20B99A]/15 text-[#20B99A]">
                  <Activity size={22} />
                </div>
                <div>
                  <p className="text-sm font-bold">Smart queue tracking</p>
                  <p className="text-xs text-slate-400">
                    A better citizen experience
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* SERVICES */}
        <section
          id="services"
          className="scroll-mt-24 px-5 py-28 md:px-10 lg:px-16"
        >
          <div className="mx-auto max-w-[1440px]">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <p className="section-label">OUR SERVICES / 01</p>
                <h2 className="section-title">
                  One platform.
                  <span className="text-[#18A98E]"> Every service.</span>
                </h2>
                <p className="mt-5 max-w-xl leading-7 text-slate-500">
                  Find the government service you need and secure your place in
                  the queue without standing in line.
                </p>
              </div>
              <button
                type="button"
                onClick={scrollToServices}
                className="flex items-center gap-2 text-sm font-bold text-[#159C83]"
              >
                Explore available services <ArrowUpRight size={18} />
              </button>
            </div>

            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {services.map((service, index) => {
                const Icon = service.icon;
                return (
                  <motion.article
                    key={service.number}
                    initial={{ opacity: 0, y: 25 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.5, delay: index * 0.1 }}
                    className="service-card group rounded-3xl border border-slate-200 bg-white p-7 transition duration-300 hover:-translate-y-2 hover:border-[#20B99A]/50 hover:shadow-xl"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F7F3] text-[#159C83] transition group-hover:bg-[#20B99A] group-hover:text-white">
                        <Icon size={26} />
                      </div>
                      <span className="text-sm font-bold text-slate-300">
                        {service.number}
                      </span>
                    </div>
                    <p className="mt-8 text-[10px] font-bold tracking-[0.13em] text-[#159C83]">
                      {service.tag}
                    </p>
                    <h3 className="mt-3 text-xl font-bold">{service.title}</h3>
                    <p className="mt-4 min-h-[72px] text-sm leading-6 text-slate-500">
                      {service.description}
                    </p>
                    <button
                      type="button"
                      onClick={scrollToServices}
                      className="mt-7 flex items-center gap-2 text-sm font-bold text-[#159C83] transition group-hover:gap-4"
                    >
                      Explore service <ArrowRight size={17} />
                    </button>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* GENERATE TOKEN */}
        <section
          id="book"
          className="scroll-mt-24 bg-[#F6F8FA] px-5 py-24 md:px-10 lg:px-16"
        >
          <div className="mx-auto max-w-3xl">
            <div className="mb-10 text-center">
              <p className="section-label">BOOK YOUR PLACE / 02</p>
              <h2 className="section-title">
                Get your digital <span className="text-[#18A98E]">token.</span>
              </h2>
              <p className="mt-4 text-slate-500">
                Enter your details and secure your place in the queue.
              </p>
            </div>

            <form
              onSubmit={handleGenerateToken}
              className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl md:p-10"
            >
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="citizenName"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Citizen name
                  </label>
                  <input
                    id="citizenName"
                    type="text"
                    value={citizenData.citizenName}
                    onChange={(e) =>
                      setCitizenData({
                        ...citizenData,
                        citizenName: e.target.value,
                      })
                    }
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#20B99A]"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="mobileNumber"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Mobile number
                  </label>
                  <input
                    id="mobileNumber"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={citizenData.mobileNumber}
                    onChange={(e) =>
                      setCitizenData({
                        ...citizenData,
                        mobileNumber: e.target.value.replace(/\D/g, ""),
                      })
                    }
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#20B99A]"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={citizenData.email}
                    onChange={(e) =>
                      setCitizenData({ ...citizenData, email: e.target.value })
                    }
                    placeholder="Enter your email address"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#20B99A]"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="department"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Department
                  </label>
                  <select
                    id="department"
                    value={citizenData.department}
                    onChange={(e) =>
                      setCitizenData({
                        ...citizenData,
                        department: e.target.value,
                        serviceType: "",
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#20B99A]"
                    required
                    disabled={catalogLoading || departmentList.length === 0}
                  >
                    <option value="">
                      {catalogLoading
                        ? "Loading departments..."
                        : "Select a department"}
                    </option>
                    {departmentList.map((department) => (
                      <option key={department._id} value={department.name}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="serviceType"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Service required
                  </label>
                  <select
                    id="serviceType"
                    value={citizenData.serviceType}
                    onChange={(e) =>
                      setCitizenData({
                        ...citizenData,
                        serviceType: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#20B99A]"
                    required
                    disabled={catalogLoading || filteredServices.length === 0}
                  >
                    <option value="">
                      {catalogLoading
                        ? "Loading services..."
                        : filteredServices.length === 0
                          ? "No services available"
                          : "Select a service"}
                    </option>
                    {filteredServices.map((service) => (
                      <option key={service._id} value={service.name}>
                        {service.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {catalogError && (
                <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                  {catalogError}
                </div>
              )}

              {!catalogLoading &&
                !catalogError &&
                departmentList.length === 0 && (
                  <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                    No active departments are available. Please contact the
                    administrator.
                  </div>
                )}

              <button
                type="submit"
                disabled={generateLoading || catalogLoading}
                className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl bg-[#20B99A] px-6 py-4 font-bold text-[#082A24] transition hover:bg-[#51DDBF] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {generateLoading ? "Generating token..." : "Generate my token"}
                {!generateLoading && <ArrowRight size={19} />}
              </button>

              {generateError && (
                <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                  {generateError}
                </div>
              )}

              {generatedToken && (
                <div className="mt-6 rounded-2xl border border-[#20B99A]/30 bg-[#E8F7F3] p-6">
                  <div className="flex items-center gap-2 text-[#159C83]">
                    <CheckCircle2 size={22} />
                    <p className="font-bold">Token generated successfully!</p>
                  </div>
                  <h3 className="mt-4 break-all text-3xl font-extrabold text-[#159C83]">
                    {generatedToken.tokenNumber}
                  </h3>
                  <p className="mt-3 text-sm text-slate-600">
                    Citizen: {generatedToken.citizenName}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Department: {generatedToken.department}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Service: {generatedToken.serviceType}
                  </p>
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    Queue position: {generatedToken.queuePosition}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Estimated wait: {generatedToken.estimatedWaitTime} minutes
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackToken(generatedToken.tokenNumber);
                      setTrackResult(generatedToken);
                      document
                        .getElementById("track")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="mt-5 rounded-xl bg-[#159C83] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#117D6B]"
                  >
                    Track this token{" "}
                    <ArrowRight className="ml-2 inline" size={16} />
                  </button>
                </div>
              )}
            </form>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section
          id="how-it-works"
          className="scroll-mt-24 bg-white px-5 py-28 md:px-10 lg:px-16"
        >
          <div className="mx-auto max-w-[1440px]">
            <div className="text-center">
              <p className="section-label">SIMPLE BY DESIGN / 03</p>
              <h2 className="section-title">
                Four steps.
                <span className="text-[#18A98E]"> No more waiting.</span>
              </h2>
              <p className="mx-auto mt-5 max-w-2xl leading-7 text-slate-500">
                From booking to service completion, everything is designed to
                make your government visit easier.
              </p>
            </div>

            <div className="mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <motion.div
                    key={step.number}
                    initial={{ opacity: 0, y: 25 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.12 }}
                    className="relative"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E8F7F3] text-[#159C83]">
                        <Icon size={27} />
                      </div>
                      <span className="text-4xl font-extrabold text-slate-100">
                        {step.number}
                      </span>
                    </div>
                    <h3 className="mt-7 text-lg font-bold">{step.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-slate-500">
                      {step.description}
                    </p>
                    {index !== 3 && (
                      <ChevronRight
                        className="absolute -right-5 top-6 hidden text-slate-300 lg:block"
                        size={22}
                      />
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* TRACK TOKEN */}
        <section
          id="track"
          className="scroll-mt-24 bg-[#101D2D] px-5 py-24 text-white md:px-10 lg:px-16"
        >
          <div className="mx-auto grid max-w-[1200px] items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="section-label">STAY IN CONTROL / 04</p>
              <h2 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
                Your queue.
                <span className="block text-[#20B99A]">Your time.</span>
                Your control.
              </h2>
              <p className="mt-6 max-w-lg leading-8 text-slate-300">
                Already have a token? Keep track of your queue position and stay
                updated on your service status.
              </p>
            </div>

            <form
              onSubmit={handleTrack}
              className="rounded-3xl border border-white/10 bg-[#1A2D42] p-7 md:p-9"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#20B99A]/10 text-[#20B99A]">
                <Ticket size={25} />
              </div>
              <h3 className="mt-6 text-2xl font-bold">Track your token</h3>
              <p className="mt-2 text-sm text-slate-400">
                Enter your token number to check your queue.
              </p>
              <label
                htmlFor="token"
                className="mt-7 block text-sm font-semibold"
              >
                Token number
              </label>
              <input
                id="token"
                value={trackToken}
                onChange={(e) => setTrackToken(e.target.value)}
                placeholder="e.g. QF-1796564605579"
                className="mt-3 w-full rounded-xl border border-white/10 bg-[#101D2D] px-5 py-4 text-white outline-none transition placeholder:text-slate-500 focus:border-[#20B99A]"
                required
              />
              <button
                type="submit"
                disabled={trackLoading}
                className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl bg-[#20B99A] px-6 py-4 font-bold text-[#082A24] transition hover:bg-[#51DDBF] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {trackLoading ? "Checking token..." : "Track my queue"}
                {!trackLoading && <ArrowRight size={19} />}
              </button>

              {trackError && (
                <div className="mt-5 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-300">
                  {trackError}
                </div>
              )}

              {trackResult && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="mt-7 overflow-hidden rounded-3xl border border-[#20B99A]/25 bg-[#101D2D] shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
                    <div>
                      <p className="text-xs font-semibold tracking-[0.18em] text-slate-400">
                        LIVE QUEUE TRACKING
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-white">
                        Your token status
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 rounded-full border border-[#20B99A]/20 bg-[#20B99A]/10 px-3 py-2">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#20B99A]" />
                      <span className="text-[10px] font-bold text-[#55DCC0]">
                        LIVE
                      </span>
                    </div>
                  </div>

                  <div className="px-6 py-7">
                    <p className="text-xs font-medium tracking-widest text-slate-400">
                      YOUR TOKEN NUMBER
                    </p>
                    <h2 className="mt-3 break-all text-4xl font-extrabold tracking-tight text-[#20B99A]">
                      {trackResult.tokenNumber}
                    </h2>
                    <div className="mt-5 flex items-center justify-between gap-3">
                      <span className="text-sm text-slate-400">
                        Current status
                      </span>
                      <span
                        className={`rounded-full px-4 py-2 text-xs font-bold ${
                          trackResult.status === "Completed"
                            ? "bg-blue-500/15 text-blue-300"
                            : trackResult.status === "In Progress"
                              ? "bg-[#20B99A]/15 text-[#55DCC0]"
                              : trackResult.status === "Skipped" ||
                                  trackResult.status === "Cancelled"
                                ? "bg-red-500/15 text-red-300"
                                : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {trackResult.status}
                      </span>
                    </div>
                  </div>

                  <div className="px-6 pb-6">
                    <p className="mb-5 text-xs font-bold tracking-widest text-slate-400">
                      SERVICE TIMELINE
                    </p>
                    <div className="space-y-5">
                      <div className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#20B99A]/15 text-[#20B99A]">
                            <CheckCircle2 size={19} />
                          </div>
                          <div className="mt-2 h-7 w-px bg-white/15" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">
                            Token Generated
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {trackResult.createdAt
                              ? new Date(trackResult.createdAt).toLocaleString()
                              : "Time unavailable"}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-full ${
                              trackResult.calledAt
                                ? "bg-[#20B99A]/15 text-[#20B99A]"
                                : "bg-[#20354A] text-slate-500"
                            }`}
                          >
                            <Activity size={19} />
                          </div>
                          <div className="mt-2 h-7 w-px bg-white/15" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">
                            Staff Called
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {trackResult.calledAt
                              ? new Date(trackResult.calledAt).toLocaleString()
                              : "Waiting for your turn"}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-4">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-full ${
                            trackResult.completedAt
                              ? "bg-[#20B99A]/15 text-[#20B99A]"
                              : "bg-[#20354A] text-slate-500"
                          }`}
                        >
                          <CheckCircle2 size={19} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">
                            Service Completed
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {trackResult.completedAt
                              ? new Date(
                                  trackResult.completedAt,
                                ).toLocaleString()
                              : "Service not completed yet"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-6 pb-6">
                    <p className="mb-5 text-xs font-bold tracking-widest text-slate-400">
                      QUEUE PROGRESS
                    </p>
                    <div className="flex items-center justify-between">
                      {["Waiting", "In Progress", "Completed"].map(
                        (step, index) => {
                          const currentStep =
                            trackResult.status === "Waiting"
                              ? 0
                              : trackResult.status === "In Progress"
                                ? 1
                                : trackResult.status === "Completed"
                                  ? 2
                                  : -1;
                          const active = index <= currentStep;

                          return (
                            <div
                              key={step}
                              className="flex flex-1 flex-col items-center"
                            >
                              <div
                                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                                  active
                                    ? "bg-[#20B99A] text-[#101D2D]"
                                    : "border border-white/20 bg-[#20354A] text-slate-400"
                                }`}
                              >
                                {index + 1}
                              </div>
                              <p
                                className={`mt-2 text-[10px] font-semibold ${active ? "text-[#55DCC0]" : "text-slate-500"}`}
                              >
                                {step}
                              </p>
                            </div>
                          );
                        },
                      )}
                    </div>
                    {["Skipped", "Cancelled"].includes(trackResult.status) && (
                      <p className="mt-4 text-center text-xs font-semibold text-red-300">
                        This token is {trackResult.status.toLowerCase()}.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 px-6">
                    <div className="rounded-2xl border border-white/10 bg-[#20354A] p-5">
                      <Users className="text-[#20B99A]" size={23} />
                      <p className="mt-4 text-3xl font-extrabold text-white">
                        {trackResult.queuePosition ?? 0}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Queue position
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#20354A] p-5">
                      <Clock3 className="text-[#20B99A]" size={23} />
                      <p className="mt-4 text-3xl font-extrabold text-white">
                        {trackResult.estimatedWaitTime ?? 0}
                        <span className="ml-1 text-sm font-medium">min</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Estimated wait
                      </p>
                    </div>
                  </div>

                  {trackResult.status === "In Progress" && (
                    <div className="px-6 pb-6 pt-5">
                      <div className="flex items-center gap-4 rounded-2xl border border-[#20B99A]/30 bg-[#20B99A]/10 p-5">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#20B99A]/15 text-[#20B99A]">
                          <Building2 size={25} />
                        </div>
                        <div>
                          <p className="text-xs font-bold tracking-widest text-slate-400">
                            YOUR SERVICE COUNTER
                          </p>
                          <p className="mt-1 text-2xl font-extrabold text-[#55DCC0]">
                            {trackResult.counterNumber ||
                              "Counter not assigned"}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            Please proceed to your assigned counter.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {trackResult.status === "Waiting" && (
                    <div className="px-6 pb-6 pt-5">
                      <button
                        type="button"
                        onClick={handleCancelToken}
                        disabled={cancelLoading}
                        className="w-full rounded-xl border border-red-400/30 bg-red-500/10 px-5 py-3 font-bold text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                      >
                        {cancelLoading ? "Cancelling..." : "Cancel my token"}
                      </button>
                    </div>
                  )}

                  {cancelMessage && (
                    <div className="mx-6 mb-5 rounded-xl border border-white/10 bg-[#20354A] p-4 text-sm text-slate-200">
                      {cancelMessage}
                    </div>
                  )}

                  <div className="mx-6 my-6 rounded-2xl border border-white/10 bg-[#1A2D42] p-5">
                    <p className="mb-4 text-xs font-bold tracking-widest text-slate-400">
                      BOOKING DETAILS
                    </p>
                    <div className="space-y-4">
                      <div className="flex justify-between gap-4 text-sm">
                        <span className="text-slate-400">Citizen</span>
                        <span className="text-right font-semibold text-white">
                          {trackResult.citizenName}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 text-sm">
                        <span className="text-slate-400">Department</span>
                        <span className="text-right font-semibold text-white">
                          {trackResult.department}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 text-sm">
                        <span className="text-slate-400">Service</span>
                        <span className="text-right font-semibold text-white">
                          {trackResult.serviceType}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 border-t border-white/10 bg-[#20B99A]/5 px-6 py-4">
                    <Activity className="text-[#20B99A]" size={19} />
                    <p className="text-xs text-slate-400">
                      Queue information automatically refreshes every 10
                      seconds.
                    </p>
                  </div>
                </motion.div>
              )}
            </form>
          </div>
        </section>

        {/* ABOUT */}
        <section id="about" className="px-5 py-24 md:px-10 lg:px-16">
          <div className="mx-auto grid max-w-[1440px] gap-12 md:grid-cols-2 md:items-center">
            <div>
              <p className="section-label">THE QFLOW PROMISE / 05</p>
              <h2 className="section-title">
                Better queues.
                <span className="block text-[#18A98E]">Better governance.</span>
              </h2>
              <p className="mt-6 leading-8 text-slate-500">
                QFLOW brings citizens and public service teams together through
                a transparent digital queue experience. Less uncertainty for
                citizens. Better visibility for staff.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                {
                  icon: Clock3,
                  title: "Save time",
                  text: "Reduce unnecessary physical waiting.",
                },
                {
                  icon: ShieldCheck,
                  title: "Build trust",
                  text: "Transparent queue information.",
                },
                {
                  icon: Smartphone,
                  title: "Easy access",
                  text: "Book from your own device.",
                },
                {
                  icon: Zap,
                  title: "Work smarter",
                  text: "Improve counter efficiency.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <Icon className="text-[#159C83]" size={25} />
                    <h3 className="mt-5 font-bold">{item.title}</h3>
                    <p className="mt-2 text-xs leading-6 text-slate-500">
                      {item.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="bg-[#0B1725] px-5 py-12 text-white md:px-10 lg:px-16">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col justify-between gap-8 border-b border-white/10 pb-10 md:flex-row">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20B99A] text-[#082A24]">
                  <Ticket size={22} />
                </div>
                <span className="text-xl font-extrabold tracking-[0.12em]">
                  QFLOW<span className="text-[#20B99A]">.</span>
                </span>
              </div>
              <p className="mt-5 max-w-sm text-sm leading-7 text-slate-400">
                Making public services more accessible, transparent and
                efficient.
              </p>
            </div>

            <div className="flex flex-wrap gap-8 text-sm text-slate-400">
              <a href="#home" className="hover:text-[#20B99A]">
                Home
              </a>
              <a href="#services" className="hover:text-[#20B99A]">
                Services
              </a>
              <a href="#how-it-works" className="hover:text-[#20B99A]">
                How it works
              </a>
              <a href="#track" className="hover:text-[#20B99A]">
                Track token
              </a>
              <a href="#about" className="hover:text-[#20B99A]">
                About
              </a>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 pt-7 text-xs text-slate-500 md:flex-row">
            <p>© 2026 QFLOW. Digital Queue Management System.</p>
            <p>Designed for smarter public services.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function App() {
  const [loginRole, setLoginRole] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const currentPath = window.location.pathname;

  const openLogin = (role) => {
    setLoginRole(role);
    setLoginError("");
    setUsername("");
    setPassword("");
  };

  const handleLogin = async (event) => {
    event.preventDefault();

    if (!loginRole) {
      setLoginError("Please select a login role.");
      return;
    }

    try {
      setLoginLoading(true);
      setLoginError("");

      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
          role: loginRole,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.token) {
        throw new Error(data.message || "Login failed. Please try again.");
      }

      localStorage.setItem("qflowToken", data.token);
      localStorage.setItem("qflowRole", data.role);
      localStorage.setItem("qflowUsername", data.username);

      window.location.href = data.role === "admin" ? "/admin" : "/staff";
    } catch (error) {
      setLoginError(error.message || "Unable to login. Please try again.");
    } finally {
      setLoginLoading(false);
    }
  };

  if (currentPath === "/staff") {
    return <StaffDashboard />;
  }

  if (currentPath === "/admin") {
    return <AdminDashboard />;
  }

  return (
    <>
      <HomePage onOpenLogin={openLogin} />

      {/* LOGIN MODAL */}
      <AnimatePresence>
        {loginRole && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
            onClick={(event) => {
              if (event.target === event.currentTarget && !loginLoading) {
                setLoginRole("");
              }
            }}
          >
            <motion.form
              initial={{ opacity: 0, y: 25, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 25, scale: 0.96 }}
              transition={{ duration: 0.25 }}
              onSubmit={handleLogin}
              className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-7 shadow-2xl"
            >
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#E8F7F3] text-[#159C83]">
                    <ShieldCheck size={25} />
                  </div>
                  <h2 className="text-2xl font-black text-slate-900">
                    {loginRole === "staff" ? "Staff Login" : "Admin Login"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Sign in to your QFLOW account
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setLoginRole("")}
                  disabled={loginLoading}
                  aria-label="Close login"
                  className="rounded-lg px-3 py-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  <X size={22} />
                </button>
              </div>

              <label
                htmlFor="loginUsername"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Username
              </label>
              <input
                id="loginUsername"
                required
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Enter username"
                className="mb-4 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[#20B99A] focus:ring-2 focus:ring-[#20B99A]/10"
              />

              <label
                htmlFor="loginPassword"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Password
              </label>
              <input
                id="loginPassword"
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter password"
                className="mb-4 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[#20B99A] focus:ring-2 focus:ring-[#20B99A]/10"
              />

              {loginError && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-600"
                >
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#159C83] py-3.5 font-bold text-white transition hover:bg-[#117D6B] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loginLoading ? "Signing in..." : "Login"}
                {!loginLoading && <ArrowRight size={18} />}
              </button>

              <p className="mt-5 text-center text-xs text-slate-400">
                QFLOW · Secure staff and administration portal
              </p>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default App;
