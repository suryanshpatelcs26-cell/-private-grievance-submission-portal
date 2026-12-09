import React, { Suspense, lazy, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  Lock,
  Mail,
  MapPin,
  Moon,
  Phone,
  Search,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { NavbarLogo3D } from '../three/NavbarLogo3D';
import { JusticeShieldSVG } from '../three/JusticeShieldSVG';

const JusticeShield3D = lazy(() =>
  import('../three/JusticeShield3D').then((m) => ({ default: m.JusticeShield3D }))
);

const PROCESS_STEPS = [
  {
    num: '01.',
    title: 'Submit Privately',
    desc: 'File your concern with supporting documents and choose whether your identity stays masked from departmental staff.',
  },
  {
    num: '02.',
    title: 'Instant Acknowledgement',
    desc: 'Receive a concurrency-safe reference code (GRV-2026-0001) and downloadable official receipt immediately upon submission.',
  },
  {
    num: '03.',
    title: 'Authorized Staff Assignment',
    desc: 'Administrators route your case to vetted department officers with strict role-based access and full assignment auditing.',
  },
  {
    num: '04.',
    title: 'Tracked Resolution',
    desc: 'Follow every milestone from Under Review to Resolved on a live seven-stage timeline with official remarks.',
  },
];

const FAQS = [
  {
    q: 'Who can see my grievance and attached documents?',
    a: 'Only you, authorized system administrators, and the specific staff member assigned to investigate your complaint can view the case. If you select Anonymous to Staff, your name, email, and Student ID remain hidden from departmental reviewers.',
  },
  {
    q: 'How do I know my complaint was actually received?',
    a: 'Every submission generates an instant server-verified reference number and an acknowledgement receipt that you can download or print immediately.',
  },
  {
    q: 'What happens if staff need more details from me?',
    a: 'When an investigator requests clarification, you receive an in-app notification and can submit a follow-up reply directly on your complaint timeline.',
  },
  {
    q: 'Can students or unauthorized users modify complaint statuses?',
    a: 'No. Status transitions and assignments are strictly enforced by server-side role permissions and recorded permanently in the audit trail.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [trackQuery, setTrackQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'staff' ? '/staff' : '/student';

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackQuery.trim().toUpperCase();
    if (!cleaned) {
      navigate('/track');
      return;
    }
    navigate(`/track/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FC] text-[#102A56] dark:bg-[#091122] dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3.5 sm:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
            <NavbarLogo3D size={36} />
            <span className="font-display text-base font-bold tracking-tight text-[#102A56] dark:text-white">
              PGMS
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
            <a href="#home" className="hover:text-[#2563EB] whitespace-nowrap">
              Home
            </a>
            <a href="#about" className="hover:text-[#2563EB] whitespace-nowrap">
              About
            </a>
            <a href="#how-it-works" className="hover:text-[#2563EB] whitespace-nowrap">
              How It Works
            </a>
            <a href="#features" className="hover:text-[#2563EB] whitespace-nowrap">
              Features
            </a>
            <a href="#contact" className="hover:text-[#2563EB] whitespace-nowrap">
              Contact
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            {user ? (
              <Link
                to={dashboardPath}
                className="rounded-lg bg-[#102A56] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#193b75] whitespace-nowrap dark:bg-[#2563EB] dark:hover:bg-blue-500"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-xs font-semibold text-[#102A56] transition-colors hover:bg-slate-100 whitespace-nowrap dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-[#102A56] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#193b75] whitespace-nowrap dark:bg-[#2563EB] dark:hover:bg-blue-500"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="home"
        className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-white via-[#F5F7FC] to-[#E9EEF6]/60 dark:border-slate-800 dark:from-[#0B1730] dark:via-[#091122] dark:to-[#091122]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-0 h-[420px] w-[420px] rounded-full bg-[#2563EB]/10 blur-3xl dark:bg-[#2563EB]/15"
        />
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-8 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-wider text-[#2563EB] dark:text-blue-400">
              Private Grievance Management System · Secure · Fair · Transparent
            </p>
            <h1
              className="font-display mt-3 font-extrabold tracking-tight text-[#102A56] dark:text-white"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                lineHeight: 1.08,
                textWrap: 'balance',
              }}
            >
              Your Voice Matters. Your Identity Stays Protected.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              A confidential campus redressal platform enabling students to report academic,
              residential, financial, or conduct grievances, receive instant server-verified
              acknowledgements, and track every stage through to verified resolution.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to={user ? '/student/submit' : '/register'}
                className="inline-flex items-center gap-2 rounded-xl bg-[#102A56] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#193d7a] whitespace-nowrap dark:bg-[#2563EB] dark:hover:bg-blue-500"
              >
                Submit a Grievance
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/track"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-[#102A56] transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Track Your Complaint
              </Link>
            </div>

            <form
              onSubmit={handleQuickTrack}
              className="mt-8 flex max-w-md items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <Search className="ml-2.5 h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Enter Reference ID (e.g., GRV-2026-0001)"
                aria-label="Complaint reference ID"
                className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-[#102A56] placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#E9EEF6] px-4 py-2 text-xs font-semibold text-[#102A56] transition-colors hover:bg-[#dce4f2] whitespace-nowrap dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Lookup
              </button>
            </form>
          </div>

          {/* 3D Justice-Shield Hero Canvas */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto flex h-[340px] w-full max-w-[440px] items-center justify-center sm:h-[420px]">
              <Suspense
                fallback={
                  <div className="flex items-center justify-center">
                    <JusticeShieldSVG size={270} />
                  </div>
                }
              >
                <JusticeShield3D className="h-full w-full" />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold tracking-wider text-[#2563EB] dark:text-blue-400">
              About the Platform
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#102A56] dark:text-white">
              Built for institutional accountability without fear of retaliation.
            </h2>
          </div>
          <div className="space-y-4 text-base leading-relaxed text-slate-600 lg:col-span-7 dark:text-slate-300">
            <p>
              Traditional grievance boxes and scattered emails often leave students unsure whether
              their concern was ever read, who is handling it, or when a resolution will arrive.
            </p>
            <p>
              The Private Grievance Management System centralizes intake, enforces strict
              role-isolated visibility, preserves every official action in an append-only timeline,
              and protects sensitive supporting evidence behind authenticated access controls.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#2563EB] dark:text-blue-400">
              How It Works
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#102A56] dark:text-white">
              Four structured stages from filing to closure.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-xl border border-slate-200 bg-[#F5F7FC] p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="font-mono text-sm font-semibold text-[#D6AD55]">{step.num}</span>
                <h3 className="font-display mt-3 text-lg font-bold text-[#102A56] dark:text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Asymmetric Bento Grid */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-[#2563EB] dark:text-blue-400">
            Key Capabilities
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#102A56] dark:text-white">
            Separate workspaces for Students, Staff, and Administrators.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-7 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-[#2563EB] dark:text-blue-400">
              <ShieldCheck className="h-5 w-5" />
              <span className="text-xs font-semibold tracking-wide">Privacy &amp; Access Isolation</span>
            </div>
            <h3 className="font-display mt-3 text-xl font-bold text-[#102A56] dark:text-white">
              Confidentiality controls and private evidence handling
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Students choose between Standard Confidential, Anonymous to Staff, or Restricted
              Ethics Review. Supporting documents are stored privately outside public web paths
              and served only over short-lived authenticated links.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-3 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-[#102A56] dark:text-slate-200">
                  Identity Masking
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Hides student details from assigned staff when requested.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#102A56] dark:text-slate-200">
                  Role Enforcement
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Students cannot view peer cases or alter statuses.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#102A56] dark:text-slate-200">
                  Audit Logging
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Every assignment and status update records actor &amp; timestamp.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#102A56] p-7 text-white dark:border-slate-800 dark:bg-[#0D1E3D]">
            <FileCheck2 className="h-5 w-5 text-[#D6AD55]" />
            <h3 className="font-display mt-3 text-xl font-bold">
              Seven-Stage Real-Time Timeline
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-blue-100/90">
              Track every case across Submitted, Acknowledged, Assigned, Under Review, In Progress,
              Resolved, and Closed with verified departmental remarks.
            </p>
            <ul className="mt-5 space-y-2 text-xs text-blue-100">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#D6AD55]" />
                Concurrency-safe GRV reference IDs
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#D6AD55]" />
                Downloadable acknowledgement receipts
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#D6AD55]" />
                Instant clarification follow-ups
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
            <Users className="h-5 w-5 text-[#2563EB] dark:text-blue-400" />
            <h3 className="font-display mt-3 text-lg font-bold text-[#102A56] dark:text-white">
              Departmental Staff Routing
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Administrators assign and reassign grievances across Academic Affairs, Hostel, Mess,
              Infrastructure, Finance, and Ethics committees with full assignment history.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            <Lock className="h-5 w-5 text-[#2563EB] dark:text-blue-400" />
            <h3 className="font-display mt-3 text-lg font-bold text-[#102A56] dark:text-white">
              Guided AI Drafting &amp; Category Advisor
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Need help writing an objective, clear description or choosing between the nine
              grievance categories? Open the AI Assistant anytime for structured drafting help and
              process guidance—without exposing private complaint records.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto max-w-4xl px-4 sm:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-wider text-[#2563EB] dark:text-blue-400">
              Frequently Asked Questions
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#102A56] dark:text-white">
              Clarity before you submit.
            </h2>
          </div>

          <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-[#F5F7FC] dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                  >
                    <span className="font-display text-sm font-semibold text-[#102A56] sm:text-base dark:text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer & Contact */}
      <footer
        id="contact"
        className="border-t border-slate-200 bg-[#102A56] text-white dark:border-slate-800 dark:bg-[#060E1F]"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:px-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-3">
              <NavbarLogo3D size={36} />
              <span className="font-display text-base font-bold">
                Private Grievance Management System
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-blue-200">
              Secure · Fair · Transparent. Institutional grievance intake, assignment, and
              resolution tracking.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-[#D6AD55]">Quick Access</h3>
            <ul className="mt-3 space-y-2 text-xs text-blue-100">
              <li>
                <Link to="/login" className="hover:underline">
                  Portal Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:underline">
                  Student Registration
                </Link>
              </li>
              <li>
                <Link to="/track" className="hover:underline">
                  Track Complaint Status
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-[#D6AD55]">
              Grievance Redressal Office
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-blue-100">
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#D6AD55]" />
                ombuds-desk@campus-grievance.edu
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#D6AD55]" />
                +1 (800) 555-0194 · Mon–Fri, 9:00 AM – 5:30 PM
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#D6AD55]" />
                Student Ethics &amp; Governance Block, Room 204
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-blue-200/75">
          © {new Date().getFullYear()} Private Grievance Management System. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
