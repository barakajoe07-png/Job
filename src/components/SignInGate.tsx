import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CreditCard,
  Globe2,
  PlaneTakeoff,
  ShieldCheck,
} from 'lucide-react';
import { KENYAN_TESTIMONIALS } from '../data/testimonials';
import { signInWithGoogle } from '../lib/firebase';

const FIVE_STEPS_PREVIEW = [
  {
    num: '01',
    title: 'Select Role & Application Form',
    fee: 'KSh 4,500',
    detail:
      'Pick an employer-sponsored job and open your verified application dossier.',
  },
  {
    num: '02',
    title: 'Document Screening',
    fee: 'KSh 8,500',
    detail:
      'Submit National ID, Birth Certificate, and Passport (or KSh 12,500 passport filing).',
  },
  {
    num: '03',
    title: 'Employer & Work Permit',
    fee: 'KSh 15,500',
    detail:
      'Signed overseas employment contract and labour entry authorisation filing.',
  },
  {
    num: '04',
    title: 'Embassy Visa & Medicals',
    fee: 'KSh 24,000',
    detail:
      'Biometrics appointment, panel medical screening, and Type D visa stamping.',
  },
  {
    num: '05',
    title: 'Flight & Arrival Settlement',
    fee: 'From KSh 11,000',
    detail:
      'Flight itinerary booking, airport pickup dispatch, and city registration.',
  },
];

const FEATURED_CORRIDORS = [
  {
    sector: 'Hospitality & Hotel',
    roles: 'Housekeepers, Front Desk, Kitchen Stewards',
    regions: 'Banff, Toronto, Dublin',
    pay: 'KSh 340,000 – 450,000 / mo eq.',
  },
  {
    sector: 'Caregiving & Support',
    roles: 'Live-in Caregivers, Senior Support Aides',
    regions: 'Mississauga, Ottawa, Surrey',
    pay: 'KSh 360,000 – 480,000 / mo eq.',
  },
  {
    sector: 'Construction & Skilled Trades',
    roles: 'Electricians, Welders, Plumbers, Carpenters',
    regions: 'Munich, Calgary, Rotterdam',
    pay: 'KSh 440,000 – 620,000 / mo eq.',
  },
  {
    sector: 'Factory, Agriculture & Logistics',
    roles: 'Packers, Greenhouse Workers, Warehouse Pickers',
    regions: 'Guelph, Montreal, Doha',
    pay: 'KSh 290,000 – 430,000 / mo eq.',
  },
];

export const SignInGate: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [corridorImgFailed, setCorridorImgFailed] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to sign in with Google.';
      setErrorMsg(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* 3-Zone Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            DiasporaPath
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#process"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              5-Step Process
            </a>
            <a
              href="#passport-help"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Passport Support
            </a>
            <a
              href="#stories"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Kenyan Stories
            </a>
            <a
              href="#sectors"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Open Sectors
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section: Unboxed Open Editorial Layout */}
      <main id="top">
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left 7 Columns: Unboxed Open Editorial Typography */}
            <div className="lg:col-span-7 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-semibold text-emerald-700 tracking-wide mb-4">
                  Kenya to Canada, Europe &amp; Gulf · Verified Employment Corridors
                </p>
                <h1
                  className="font-display font-bold text-slate-900 tracking-tight leading-[1.08] text-balance mb-6"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)' }}
                >
                  Step-by-step overseas jobs, passport help, and visa tracking in Kenyan Shillings.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mb-8">
                  Browse 41+ vetted hospitality, caregiving, trade, factory, and farm openings. Pay one transparent KSh fee per milestone via M-Pesa or Card to open your application form, document review, work permit filing, and flight itinerary.
                </p>

                {errorMsg && (
                  <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {errorMsg}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="min-h-[46px] inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {loading
                        ? 'Connecting Google Account...'
                        : 'Sign In with Google to Start'}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                  <a
                    href="#process"
                    className="min-h-[46px] inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors duration-150 whitespace-nowrap"
                  >
                    See 5-Step Fee Schedule
                  </a>
                </div>

                <p className="text-xs text-slate-600 mt-4 leading-relaxed">
                  No passport yet? We check your passport status after sign-in and support KSh 12,500 eCitizen passport filing.
                </p>
              </div>

              {/* Hairline-Divided Quantitative Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 mt-10 pt-6 border-t border-slate-200">
                <div className="pb-3 sm:pb-0 sm:pr-5">
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    41+
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Verified Overseas Roles
                  </p>
                </div>
                <div className="py-3 sm:py-0 sm:px-5">
                  <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                    KSh 4,500
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Step 1 Application Fee
                  </p>
                </div>
                <div className="pt-3 sm:pt-0 sm:pl-5">
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    5 Milestones
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Form to City Arrival
                  </p>
                </div>
              </div>
            </div>

            {/* Right 5 Columns: Solid Framed Documentary Image + Deep Forest Caption */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="flex-1 bg-slate-900 rounded-xl overflow-hidden flex flex-col border border-slate-200">
                <div className="relative flex-1 min-h-[280px] bg-slate-800">
                  {heroImgFailed ? (
                    <div className="w-full h-full min-h-[280px] bg-slate-900 flex flex-col items-center justify-center p-6 text-center text-white">
                      <Globe2 className="w-10 h-10 text-emerald-400 mb-3" />
                      <p className="font-display text-base font-semibold">
                        Kenyan Hospitality &amp; Trade Placements
                      </p>
                    </div>
                  ) : (
                    <img
                      src="/src/assets/images/kenyan_worker_placement_1796746812883.jpg"
                      alt="Kenyan hospitality supervisors on duty at a Canadian hotel reception"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full lg:h-full object-cover"
                    />
                  )}
                </div>
                <div className="bg-[#064E3B] text-white p-6">
                  <p className="text-xs font-medium text-emerald-200 mb-1.5">
                    Verified Placement · Toronto &amp; Banff Corridors
                  </p>
                  <p className="font-display text-base font-semibold leading-snug">
                    Direct employer contracts across hospitality, caregiving, trades, and cold-chain logistics.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Solid Slate 5-Step Guided Process Ledger */}
        <section
          id="process"
          className="bg-slate-900 text-white py-16 border-y border-slate-800"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-emerald-400 mb-2">
                  Transparent Milestone Billing in KSh
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white text-balance">
                  Pay one clear step at a time—never opaque lump sums.
                </h2>
              </div>
              <p className="text-sm text-slate-300 max-w-md leading-relaxed">
                Every fee is denominated in Kenyan Shillings and paid via M-Pesa or Card only when you reach that stage.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 border-y border-slate-700 divide-y md:divide-y-0 md:divide-x divide-slate-700">
              {FIVE_STEPS_PREVIEW.map((step) => (
                <div
                  key={step.num}
                  className="py-5 md:px-5 first:md:pl-0 last:md:pr-0 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                        {step.num}.
                      </span>
                      <span className="font-mono text-xs font-semibold text-white tabular-nums">
                        {step.fee}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-white leading-snug">
                      {step.title}
                    </h3>
                    <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                      {step.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Solid Highlight Row for No-Passport Support */}
            <div
              id="passport-help"
              className="bg-[#064E3B] border border-emerald-700 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <CreditCard className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-white">
                    No International Passport Yet? Add eCitizen Passport Processing for KSh 12,500
                  </p>
                  <p className="text-xs text-emerald-100 mt-1 leading-relaxed">
                    During sign-in, tell us whether you already hold a valid passport. If not, we handle eCitizen booking, document packaging, and tracking for KSh 12,500.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="min-h-[42px] px-5 py-2.5 text-xs font-semibold text-slate-900 bg-white hover:bg-emerald-50 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Check Passport &amp; Start
              </button>
            </div>
          </div>
        </section>

        {/* Section 3: Asymmetric Bento Kenyan Testimonials + JKIA Asset */}
        <section
          id="stories"
          className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 space-y-8"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-emerald-700 mb-1.5">
                Verified Kenyan Applicant Outcomes
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                Applicants from Eldoret, Nyeri, Kisumu, and Kericho now working abroad.
              </h2>
            </div>
            <p className="text-xs text-slate-600 max-w-sm">
              Every milestone, employer offer, and KSh payment log is recorded inside the applicant workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Asymmetric Bento Stories Grid */}
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-6 gap-4">
              {KENYAN_TESTIMONIALS.map((item, index) => {
                const spanClass =
                  index === 0 || index === 3 ? 'sm:col-span-4' : 'sm:col-span-2';
                return (
                  <article
                    key={item.id}
                    className={`${spanClass} rounded-xl p-6 border flex flex-col justify-between gap-5 ${
                      item.featured
                        ? 'bg-[#064E3B] border-emerald-800 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="space-y-3">
                      <div
                        className={`text-xs font-medium flex flex-wrap items-center gap-1.5 ${
                          item.featured ? 'text-emerald-200' : 'text-emerald-700'
                        }`}
                      >
                        <span>{item.timeline}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {item.highlightMetric}
                        </span>
                      </div>
                      <p
                        className={`text-sm leading-relaxed ${
                          item.featured ? 'text-white' : 'text-slate-700'
                        }`}
                      >
                        “{item.quote}”
                      </p>
                    </div>

                    <div
                      className={`pt-4 border-t ${
                        item.featured ? 'border-emerald-700' : 'border-slate-200'
                      }`}
                    >
                      <p
                        className={`font-display text-sm font-bold ${
                          item.featured ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {item.fullName}
                      </p>
                      <p
                        className={`text-xs mt-0.5 ${
                          item.featured ? 'text-emerald-100' : 'text-slate-600'
                        }`}
                      >
                        {item.role} · {item.employer}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          item.featured ? 'text-emerald-200' : 'text-slate-500'
                        }`}
                      >
                        {item.hometown} → {item.destination}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Second Visual Asset: Departure Concourse */}
            <div className="lg:col-span-4 bg-slate-900 border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="flex-1 min-h-[240px] bg-slate-800">
                {corridorImgFailed ? (
                  <div className="w-full h-full min-h-[240px] bg-slate-900 flex flex-col items-center justify-center p-6 text-center text-white">
                    <PlaneTakeoff className="w-10 h-10 text-emerald-400 mb-3" />
                    <p className="font-display text-base font-semibold">
                      JKIA Departure to Arrival Support
                    </p>
                  </div>
                ) : (
                  <img
                    src="/src/assets/images/portal_departure_gate_1796745102154.jpg"
                    alt="International airport departure gate concourse"
                    referrerPolicy="no-referrer"
                    onError={() => setCorridorImgFailed(true)}
                    className="w-full h-full lg:h-full object-cover"
                  />
                )}
              </div>
              <div className="bg-slate-900 text-white p-6 space-y-3 border-t border-slate-800">
                <p className="text-xs font-semibold text-emerald-400">
                  Nairobi JKIA Departure Desk
                </p>
                <p className="font-display text-lg font-bold leading-snug">
                  Flight PNR issuance &amp; host-city arrival registration included in Step 5.
                </p>
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors duration-150 cursor-pointer"
                >
                  Open Relocation Tracker
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Open Sectors Hairline Ledger */}
        <section
          id="sectors"
          className="bg-slate-50 border-t border-slate-200 py-16"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  Sectors Hiring Now
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Sign in with Google to inspect all 41+ open roles, check eligibility, and start Step 1.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Briefcase className="w-4 h-4" />
                <span>Browse All 41 Jobs</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl overflow-hidden divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {FEATURED_CORRIDORS.map((item) => (
                <div
                  key={item.sector}
                  className="p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">
                      {item.sector}
                    </p>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                      {item.roles}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-100 text-xs">
                    <p className="text-slate-500">{item.regions}</p>
                    <p className="font-mono font-semibold text-emerald-700 tabular-nums mt-1">
                      {item.pay}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-slate-900">
              DiasporaPath
            </span>
            <span aria-hidden="true">·</span>
            <span>Overseas Employment &amp; Visa Guidance (KSh)</span>
          </div>
          <p className="text-slate-500">
            Verified Kenyan Shilling milestone ledger
          </p>
        </div>
      </footer>
    </div>
  );
};
