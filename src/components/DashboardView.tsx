import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Camera,
  CheckCircle2,
  CreditCard,
  Mic,
  ShieldAlert,
} from 'lucide-react';
import { KENYAN_TESTIMONIALS } from '../data/testimonials';
import { formatKes, toKenyanShillings } from '../lib/validation';
import type {
  DocumentStatus,
  FeeItem,
  FlightBooking,
  FlightStatus,
  JobApplication,
  JobListing,
  UserProfile,
  VaultDocument,
} from '../types/portal';
import { GuidedApplicationSteps } from './GuidedApplicationSteps';
import type { NavSection } from './WorkspaceLayout';

interface DashboardViewProps {
  uid: string;
  liveJobs: JobListing[];
  profile: UserProfile | null;
  documents: VaultDocument[];
  applications: JobApplication[];
  fees: FeeItem[];
  flights: FlightBooking[];
  selectedAppId: string | null;
  onSelectAppId: (appId: string) => void;
  onStartJob: (job: JobListing) => Promise<void>;
  onPayStepFee: (app: JobApplication, fee: FeeItem, paymentRef: string) => Promise<void>;
  onPayPassportFee: () => Promise<void>;
  onSaveProfileAndCompleteStep1: (updates: Partial<UserProfile>) => Promise<void>;
  onUploadDoc: (
    docId: string,
    payload: {
      title: string;
      referenceNumber: string;
      issueDate: string;
      expiryDate: string;
      fileName: string;
      fileSizeLabel: string;
      backFileName?: string;
      backFileSizeLabel?: string;
      imageDimensions?: string;
      imageFingerprint?: string;
      status?: DocumentStatus;
    },
  ) => Promise<void>;
  onCompleteStep: (app: JobApplication, stepNumber: number, note: string) => Promise<void>;
  onSaveFlightAndCompleteStep5: (
    flightId: string,
    payload: {
      airline: string;
      flightNumber: string;
      originAirport: string;
      destinationAirport: string;
      departureDate: string;
      arrivalDate: string;
      bookingRef: string;
      status: FlightStatus;
      baggageAllowance: string;
      transitCity: string;
      terminalNotes: string;
    },
  ) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  uid,
  liveJobs,
  profile,
  documents,
  applications,
  fees,
  flights,
  selectedAppId,
  onSelectAppId,
  onStartJob,
  onPayStepFee,
  onPayPassportFee,
  onSaveProfileAndCompleteStep1,
  onUploadDoc,
  onCompleteStep,
  onSaveFlightAndCompleteStep5,
  onNavigate,
}) => {
  const [payingPassportFee, setPayingPassportFee] = useState(false);

  const handlePayPassportFeeClick = async () => {
    setPayingPassportFee(true);
    try {
      await onPayPassportFee();
    } finally {
      setPayingPassportFee(false);
    }
  };

  const activeApp =
    applications.find((a) => a.id === selectedAppId) || applications[0] || null;

  const featuredJobs = liveJobs.slice(0, 6);

  const nationalIdDoc = documents.find((d) => d.docType === 'National ID');
  const needsNationalIdPhotos =
    !nationalIdDoc ||
    nationalIdDoc.status === 'Missing' ||
    !nationalIdDoc.fileName ||
    !nationalIdDoc.backFileName;
  const needsPassportFee =
    Boolean(profile && profile.hasPassport === false && profile.passportFeeStatus !== 'Paid');
  const passportActivePaid =
    Boolean(profile && profile.hasPassport === false && profile.passportFeeStatus === 'Paid');
  const needsLanguageVoice = !profile?.voiceRecordedAt || !profile?.fluencyScore;

  const renderPreScreeningStrip = () => {
    const hasPending = needsNationalIdPhotos || needsPassportFee || needsLanguageVoice;
    if (!hasPending && !passportActivePaid) return null;

    return (
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
          <p className="text-xs font-bold text-slate-900">
            Pre-Screening Verification Checklist
          </p>
          <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums">
            {[needsNationalIdPhotos, needsPassportFee, needsLanguageVoice].filter(Boolean).length} item(s) remaining
          </span>
        </div>

        <div className="divide-y divide-slate-200">
          {needsNationalIdPhotos && (
            <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">
                    National ID Front &amp; Back Photos Required
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    Upload clear Front and Back National ID photos in Step 1 below or in your Document Vault to block fraudsters.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('profile_vault')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Upload ID Photos</span>
              </button>
            </div>
          )}

          {needsPassportFee && (
            <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">
                    Passport Processing Fee Due:{' '}
                    <span className="font-mono tabular-nums">KSh 12,500</span>
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    You indicated no valid passport yet. Pay the one-time eCitizen processing fee so our team can file alongside your job process.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={payingPassportFee}
                onClick={handlePayPassportFeeClick}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>
                  {payingPassportFee ? 'Confirming...' : 'Pay KSh 12,500'}
                </span>
              </button>
            </div>
          )}

          {passportActivePaid && (
            <div className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-emerald-50 text-xs text-emerald-900">
              <span>
                <strong>Passport Processing Active:</strong> Fee paid (
                <span className="font-mono font-semibold tabular-nums">KSh 12,500</span>
                {profile?.passportFeeRef ? ` · Ref: ${profile.passportFeeRef}` : ''}). Add your passport number once issued.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('profile_vault')}
                className="font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Update Passport #
              </button>
            </div>
          )}

          {needsLanguageVoice && (
            <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Mic className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">
                    Language Fluency &amp; Voice Explanation
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    Take a short English, Swahili, French, German, or Arabic fluency quiz and record a brief voice note explaining why you need the job.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('language_test')}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Take Language &amp; Voice Test</span>
              </button>
            </div>
          )}
        </div>
      </section>
    );
  };

  if (!activeApp) {
    return (
      <div className="space-y-6">
        {/* Solid Deep Forest Emerald Welcome Card — Hairline Divided 5-Step Strip */}
        <section className="bg-[#064E3B] text-white border border-emerald-900 rounded-xl overflow-hidden">
          <div className="p-6 sm:p-8">
            <p className="text-xs font-semibold text-emerald-200 mb-1.5">
              Step-by-Step Relocation Support · Kenyan Shillings (KSh)
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white text-balance">
              Welcome, {profile?.fullName || 'Applicant'}. Select a job to begin Step 1.
            </h2>
            <p className="text-sm text-emerald-100 mt-2 max-w-2xl leading-relaxed">
              Pick any verified overseas opening below. You unlock your Application Form with a single Step 1 payment in KSh, and our Nairobi-to-destination coordinators guide each remaining step in order.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 border-t border-emerald-800 bg-emerald-900 divide-y sm:divide-y-0 sm:divide-x divide-emerald-800 text-xs">
            {[
              { n: '01', t: 'Pay Form Fee', d: 'Unlock application form', fee: 'KSh 4,500' },
              { n: '02', t: 'Verify Docs', d: 'Passport, ID & Birth Cert', fee: 'KSh 8,500' },
              { n: '03', t: 'Work Permit', d: 'Contract & LMIA filing', fee: 'KSh 15,500' },
              { n: '04', t: 'Embassy Visa', d: 'Biometrics & medicals', fee: 'KSh 24,000' },
              { n: '05', t: 'Flight & Arrival', d: 'PNR & city registration', fee: 'From KSh 11,000' },
            ].map((s) => (
              <div key={s.n} className="p-4">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-mono font-bold text-emerald-300 tabular-nums">{s.n}</span>
                  <span className="font-mono text-[11px] font-semibold text-white tabular-nums">
                    {s.fee}
                  </span>
                </div>
                <p className="font-semibold text-white">{s.t}</p>
                <p className="text-emerald-200 mt-0.5">{s.d}</p>
              </div>
            ))}
          </div>
        </section>

        {renderPreScreeningStrip()}

        {/* Popular Openings Solid Table */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Recommended Openings Across Sectors
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick a role to launch your guided 5-step tracker, or inspect all {liveJobs.length} jobs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>View All {liveJobs.length} Jobs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-200">
            {featuredJobs.map((job) => (
              <div
                key={job.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 transition-colors duration-150"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{job.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {job.employer} · {job.city}, {job.country} · {job.sector}
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {job.salaryLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartJob(job)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Select &amp; Start Step 1</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Kenyan Applicant Stories Strip */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">
              Recent Kenyan Placements
            </h3>
            <span className="text-xs text-slate-500">
              Eldoret · Nyeri · Kisumu · Kericho
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {KENYAN_TESTIMONIALS.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl p-5 border flex flex-col justify-between gap-4 ${
                  item.featured
                    ? 'bg-slate-900 border-slate-800 text-white'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="space-y-2">
                  <p
                    className={`text-[11px] font-semibold ${
                      item.featured ? 'text-emerald-400' : 'text-emerald-700'
                    }`}
                  >
                    {item.timeline} · {item.highlightMetric}
                  </p>
                  <p
                    className={`text-xs leading-relaxed ${
                      item.featured ? 'text-slate-200' : 'text-slate-600'
                    }`}
                  >
                    “{item.quote}”
                  </p>
                </div>
                <div
                  className={`pt-3 border-t text-xs ${
                    item.featured ? 'border-slate-800' : 'border-slate-200'
                  }`}
                >
                  <p className="font-bold">{item.fullName}</p>
                  <p className={item.featured ? 'text-slate-400' : 'text-slate-500'}>
                    {item.hometown} → {item.destination}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const appFees = fees.filter((f) => f.applicationId === activeApp.id);
  const totalPaid = appFees
    .filter((f) => f.status === 'Paid')
    .reduce((sum, f) => sum + toKenyanShillings(f.amount, f.currency), 0);
  const totalRemaining = appFees
    .filter((f) => f.status === 'Pending')
    .reduce((sum, f) => sum + toKenyanShillings(f.amount, f.currency), 0);
  const completedStepsCount = activeApp.visaSteps.filter(
    (s) => s.status === 'Completed',
  ).length;
  const activeFlight =
    flights.find((f) => f.applicationId === activeApp.id) || null;

  return (
    <div className="space-y-6">
      {/* Dominant Visual Anchor: Dark Slate Active Application Card with Hairline Metric Row */}
      <section className="bg-slate-900 text-white border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mb-1.5">
              <span className="font-semibold text-emerald-400">Active Application</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-white">
                {activeApp.caseNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeApp.stage}</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              {activeApp.jobTitle} — {activeApp.city}, {activeApp.country}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {activeApp.employer} · {activeApp.salaryLabel} · Next:{' '}
              {activeApp.nextActionLabel}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 shrink-0">
            {applications.length > 1 && (
              <select
                value={activeApp.id}
                onChange={(e) => onSelectAppId(e.target.value)}
                className="min-h-[40px] px-3 py-2 text-xs font-medium text-white bg-slate-800 border border-slate-700 rounded-lg focus:outline-none focus:border-emerald-500"
              >
                {applications.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.jobTitle} ({a.country})
                  </option>
                ))}
              </select>
            )}

            <div className="min-w-[210px]">
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="text-xs font-medium text-slate-300 tabular-nums">
                  Step {Math.min(5, completedStepsCount + 1)} of {activeApp.visaSteps.length}
                </span>
                <span className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                  {activeApp.progressPercent}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-200"
                  style={{ width: `${activeApp.progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Hairline-Divided 3-Column KSh & Milestone Row (Zero Nested Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-slate-800 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 text-xs">
          <div className="px-6 py-4">
            <span className="text-slate-400 block">Milestones Completed</span>
            <span className="font-mono text-base font-bold text-white tabular-nums mt-0.5 block">
              {completedStepsCount} / {activeApp.visaSteps.length} Steps
            </span>
          </div>
          <div className="px-6 py-4 bg-[#064E3B]">
            <span className="text-emerald-200 block">Step Fees Paid So Far</span>
            <span className="font-mono text-base font-bold text-white tabular-nums mt-0.5 block">
              {formatKes(totalPaid)}
            </span>
          </div>
          <div className="px-6 py-4">
            <span className="text-slate-400 block">Remaining Step Fees</span>
            <span className="font-mono text-base font-bold text-white tabular-nums mt-0.5 block">
              {formatKes(totalRemaining)}
            </span>
          </div>
        </div>
      </section>

      {renderPreScreeningStrip()}

      {/* Main 5-Step Assisted Workflow */}
      <GuidedApplicationSteps
        uid={uid}
        app={activeApp}
        profile={profile}
        documents={documents}
        fees={fees}
        flight={activeFlight}
        onPayStepFee={(fee, refCode) => onPayStepFee(activeApp, fee, refCode)}
        onPayPassportFee={onPayPassportFee}
        onSaveProfileAndCompleteStep1={onSaveProfileAndCompleteStep1}
        onUploadDoc={onUploadDoc}
        onCompleteStep={(stepNum, note) => onCompleteStep(activeApp, stepNum, note)}
        onSaveFlightAndCompleteStep5={onSaveFlightAndCompleteStep5}
      />

      {/* Recent Case Updates */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Latest Updates on This Application</span>
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('submissions')}
            className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            All Applications &amp; Officer Simulator
          </button>
        </div>
        <div className="space-y-2">
          {activeApp.activityLog.slice(0, 4).map((log) => (
            <div
              key={log.id}
              className="flex items-start justify-between gap-4 py-2 border-b border-slate-100 last:border-b-0 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900">{log.title}</p>
                <p className="text-slate-600">{log.detail}</p>
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                {log.timestampIso.slice(0, 10)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
