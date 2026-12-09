import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Home,
  Plane,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { ALL_REGIONS, ALL_SECTORS } from '../data/jobsCatalog';
import { evaluateEligibility } from '../lib/eligibility';
import type {
  JobApplication,
  JobListing,
  UserProfile,
  VaultDocument,
} from '../types/portal';
import type { NavSection } from './WorkspaceLayout';

interface JobsDirectoryViewProps {
  liveJobs: JobListing[];
  profile: UserProfile | null;
  documents: VaultDocument[];
  applications: JobApplication[];
  onSelectAndStartJob: (job: JobListing) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const JobsDirectoryView: React.FC<JobsDirectoryViewProps> = ({
  liveJobs,
  profile,
  documents,
  applications,
  onSelectAndStartJob,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('All Regions');
  const [sectorFilter, setSectorFilter] = useState<string>('All Sectors');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string>(liveJobs[0]?.id || '');
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const appliedJobIds = useMemo(
    () => new Set(applications.map((a) => a.jobId)),
    [applications],
  );

  const enrichedJobs = useMemo(() => {
    return liveJobs.map((job) => ({
      job,
      eligibility: evaluateEligibility(job, profile, documents),
      alreadyApplied: appliedJobIds.has(job.id),
    }));
  }, [liveJobs, profile, documents, appliedJobIds]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedJobs.filter(({ job, eligibility }) => {
      if (regionFilter !== 'All Regions' && job.region !== regionFilter) return false;
      if (sectorFilter !== 'All Sectors' && job.sector !== sectorFilter) return false;
      if (eligibleOnly && !eligibility.eligibleNow) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.employer.toLowerCase().includes(q) ||
        job.city.toLowerCase().includes(q) ||
        job.country.toLowerCase().includes(q) ||
        job.sector.toLowerCase().includes(q)
      );
    });
  }, [enrichedJobs, regionFilter, sectorFilter, eligibleOnly, searchQuery]);

  const selectedItem =
    filteredJobs.find((item) => item.job.id === selectedJobId) ||
    filteredJobs[0] ||
    null;

  const handleStart = async (job: JobListing) => {
    setSubmittingId(job.id);
    try {
      await onSelectAndStartJob(job);
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search role, city, country, or employer..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center p-1 bg-slate-100 rounded-lg gap-0.5">
              {ALL_REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => setRegionFilter(region)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    regionFilter === region
                      ? 'bg-white text-slate-900 border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {region}
                </button>
              ))}
            </div>

            <label className="min-h-[40px] inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none px-2">
              <input
                type="checkbox"
                checked={eligibleOnly}
                onChange={(e) => setEligibleOnly(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <span>Eligible Now Only</span>
            </label>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {ALL_SECTORS.map((sector) => (
            <button
              key={sector}
              type="button"
              onClick={() => setSectorFilter(sector)}
              className={`min-h-[38px] px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                sectorFilter === sector
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              {sector}
            </button>
          ))}
        </div>
      </section>

      {/* Split-Pane Directory + Eligibility & Start Step 1 Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-900 tabular-nums">{filteredJobs.length}</strong> manual &amp; skilled vacancies
            </span>
            <span>Select a role to check eligibility</span>
          </div>

          {filteredJobs.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No jobs match your current filters
              </p>
              <button
                type="button"
                onClick={() => {
                  setRegionFilter('All Regions');
                  setSectorFilter('All Sectors');
                  setEligibleOnly(false);
                  setSearchQuery('');
                }}
                className="mt-4 min-h-[40px] px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[760px] overflow-y-auto">
              {filteredJobs.map(({ job, eligibility, alreadyApplied }) => {
                const isSelected = selectedItem?.job.id === job.id;
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setSelectedJobId(job.id)}
                    className={`w-full text-left px-5 py-4 transition-colors duration-150 cursor-pointer block ${
                      isSelected ? 'bg-emerald-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {job.title}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5 truncate">
                          {job.employer} · {job.city}, {job.country} · {job.sector}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {job.salaryLabel}
                        </p>
                        <p
                          className={`text-[11px] font-medium mt-0.5 whitespace-nowrap tabular-nums ${
                            alreadyApplied
                              ? 'text-emerald-700'
                              : eligibility.eligibleNow
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {alreadyApplied
                            ? 'In Progress'
                            : eligibility.eligibleNow
                              ? '100% Eligible'
                              : `${eligibility.scorePercent}% Match`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span>{job.sponsorshipType}</span>
                      <span aria-hidden="true">·</span>
                      <span>Processing: {job.processingWindow}</span>
                      {job.housingIncluded && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Housing Included</span>
                        </>
                      )}
                      {job.flightCovered && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Flight Paid by Employer</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="lg:col-span-5 lg:sticky lg:top-20 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {selectedItem ? (
            <div>
              <div className="bg-slate-900 text-white p-6">
                <p className="text-xs font-medium text-emerald-400">
                  {selectedItem.job.sector} · {selectedItem.job.country}
                </p>
                <h2 className="font-display text-xl font-bold text-white mt-1">
                  {selectedItem.job.title}
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  {selectedItem.job.employer} · {selectedItem.job.city}, {selectedItem.job.country}
                </p>
              </div>
              <div className="p-6 space-y-5">

              <div className="grid grid-cols-2 gap-4 py-3.5 border-y border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block">Monthly Salary</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5 block">
                    {selectedItem.job.salaryLabel}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Processing Time</span>
                  <span className="font-semibold text-slate-900 mt-0.5 block">
                    {selectedItem.job.processingWindow}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Sponsorship</span>
                  <span className="font-medium text-slate-800 mt-0.5 block">
                    {selectedItem.job.sponsorshipType}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Step 1 Form Access Fee</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5 block">
                    {selectedItem.job.region === 'Europe'
                      ? 'KSh 4,200'
                      : 'KSh 4,500'}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-1.5">
                  Role Duties &amp; Relocation Support
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {selectedItem.job.dutiesSummary}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <Home className="w-3.5 h-3.5 text-slate-400" />
                    {selectedItem.job.housingIncluded ? 'Employer Housing Provided' : 'Housing Assistance'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Plane className="w-3.5 h-3.5 text-slate-400" />
                    {selectedItem.job.flightCovered ? 'Flight Ticket Covered' : 'Step-by-Step Flight Support'}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Quick Eligibility Check</span>
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                    {selectedItem.eligibility.scorePercent}% Match
                  </span>
                </div>
                <div className="space-y-1.5">
                  {selectedItem.eligibility.passedChecks.slice(0, 3).map((chk) => (
                    <div key={chk} className="flex items-start gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{chk}</span>
                    </div>
                  ))}
                  {selectedItem.eligibility.missingChecks.slice(0, 2).map((chk) => (
                    <div key={chk} className="flex items-start gap-2 text-xs text-slate-600">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>{chk} (handled in Steps 1 &amp; 2)</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200">
                {selectedItem.alreadyApplied ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('dashboard')}
                    className="w-full min-h-[42px] py-2.5 px-4 text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors duration-150 cursor-pointer"
                  >
                    Open Guided Steps for This Role
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submittingId === selectedItem.job.id}
                    onClick={() => handleStart(selectedItem.job)}
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors duration-150 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {submittingId === selectedItem.job.id
                        ? 'Opening Application...'
                        : 'Select Job & Start Step 1'}
                    </span>
                  </button>
                )}
                <p className="text-[11px] text-slate-500 mt-2 text-center">
                  Opens your guided 5-step tracker. Pay the Step 1 fee to unlock the Application Form and receive full step-by-step support.
                </p>
              </div>
              </div>
            </div>
          ) : (
            <div className="p-6">
              <p className="text-xs text-slate-500">Select a job listing to inspect eligibility.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
