import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Plane,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { APPLICATION_STAGES } from '../data/visaTemplates';
import { getDocPreviewFromLocal } from '../lib/docImageProcessor';
import type {
  ApplicationStage,
  DocumentStatus,
  JobApplication,
  VaultDocument,
} from '../types/portal';
import type { NavSection } from './WorkspaceLayout';

interface SubmissionsViewProps {
  uid: string;
  applications: JobApplication[];
  documents: VaultDocument[];
  selectedAppId: string | null;
  onSelectAppId: (id: string) => void;
  onSimulateStage: (
    app: JobApplication,
    stage: ApplicationStage,
    note: string,
  ) => Promise<void>;
  onSimulateDocReview: (
    docId: string,
    status: DocumentStatus,
    note: string,
  ) => Promise<void>;
  onDeleteApplication: (appId: string) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const SubmissionsView: React.FC<SubmissionsViewProps> = ({
  uid,
  applications,
  documents,
  selectedAppId,
  onSelectAppId,
  onSimulateStage,
  onSimulateDocReview,
  onDeleteApplication,
  onNavigate,
}) => {
  const activeApp =
    applications.find((a) => a.id === selectedAppId) || applications[0] || null;

  const [simStage, setSimStage] = useState<ApplicationStage>(
    activeApp?.stage || 'Document Screening',
  );
  const [simNote, setSimNote] = useState('');
  const [simBusy, setSimBusy] = useState(false);

  const handleStageUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;
    setSimBusy(true);
    try {
      await onSimulateStage(activeApp, simStage, simNote);
      setSimNote('');
    } finally {
      setSimBusy(false);
    }
  };

  if (applications.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h2 className="font-display text-lg font-bold text-slate-900">
          No Submissions Yet
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto mt-1.5 mb-5">
          Once you apply to any role in the Jobs Directory, you will see real-time stage progression, officer feedback, and simulation controls here.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('jobs')}
          className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
        >
          Explore Jobs &amp; Apply
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left 5 Cols: All Submissions List */}
      <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              All Submitted Applications
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time status for every role submitted
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
            {applications.length} total
          </span>
        </div>

        <div className="divide-y divide-slate-200">
          {applications.map((app) => {
            const isSelected = activeApp?.id === app.id;
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  onSelectAppId(app.id);
                  setSimStage(app.stage);
                }}
                className={`w-full text-left px-5 py-4 transition-colors cursor-pointer block ${
                  isSelected ? 'bg-emerald-50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {app.jobTitle}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 truncate">
                      {app.employer} · {app.city}, {app.country}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-900 tabular-nums shrink-0">
                    {app.progressPercent}%
                  </span>
                </div>

                <div className="mt-2.5 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{ width: `${app.progressPercent}%` }}
                  />
                </div>

                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span className="font-medium text-slate-800">{app.stage}</span>
                  <span className="font-mono tabular-nums">{app.caseNumber}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right 7 Cols: Active Case Detail + Agency / Employer Status Simulator */}
      {activeApp && (
        <div className="xl:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-slate-500 tabular-nums">
                  {activeApp.caseNumber} · {activeApp.sector}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                  {activeApp.jobTitle}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {activeApp.employer} · {activeApp.city}, {activeApp.country} · {activeApp.salaryLabel}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Plane className="w-3.5 h-3.5" />
                  <span>Open Guided Steps &amp; Fees</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteApplication(activeApp.id)}
                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  title="Withdraw submission"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 7-Stage Pipeline Progress (Hairline-Divided Track) */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-slate-900">
                  Current Stage: {activeApp.stage}
                </span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {activeApp.progressPercent}% Complete
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 border border-slate-200 rounded-lg overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                {APPLICATION_STAGES.map((stage, idx) => {
                  const currentIdx = APPLICATION_STAGES.indexOf(activeApp.stage);
                  const reached = idx <= currentIdx;
                  const isCurrent = idx === currentIdx;
                  return (
                    <div
                      key={stage}
                      className={`p-2.5 text-[11px] leading-tight ${
                        isCurrent
                          ? 'bg-[#064E3B] text-white font-semibold'
                          : reached
                            ? 'bg-emerald-50 text-slate-900 font-medium'
                            : 'bg-slate-50 text-slate-500'
                      }`}
                    >
                      <span className="font-mono block mb-0.5 tabular-nums">
                        0{idx + 1}
                      </span>
                      <span>{stage}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Officer Summary & Next Action */}
            <div className="pt-4 border-t border-slate-200 text-xs space-y-1">
              <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                <span>Next Required Action</span>
              </p>
              <p className="text-slate-700">{activeApp.nextActionLabel}</p>
              {activeApp.officerSummary && (
                <p className="text-slate-500 pt-1">
                  Officer note: {activeApp.officerSummary}
                </p>
              )}
            </div>

            {/* Activity Timeline */}
            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">
                Real-Time Submission Audit Log
              </h3>
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {activeApp.activityLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 py-2 border-b border-slate-100 last:border-b-0 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{entry.title}</p>
                      <p className="text-slate-600 mt-0.5">{entry.detail}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums block">
                        {entry.timestampIso.slice(0, 10)}
                      </span>
                      <span className="text-[11px] text-slate-500">{entry.actor}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Agency / Employer Real-Time Status Simulator */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Agency &amp; Employer Status Simulator
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                Test live tracking updates
              </span>
            </div>

            <p className="text-xs text-slate-600">
              Simulate how an overseas employer or immigration officer advances your case, issues a job offer, verifies your Passport/ID/Birth Certificate, and unlocks visa &amp; flight milestones in real time.
            </p>

            {activeApp.stage === 'Arrived & Settled' ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>This application has reached its final Arrived &amp; Settled milestone.</span>
              </div>
            ) : (
              <form onSubmit={handleStageUpdate} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Target Hiring / Relocation Stage
                    </label>
                    <select
                      value={simStage}
                      onChange={(e) => setSimStage(e.target.value as ApplicationStage)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                    >
                      {APPLICATION_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Officer / Employer Update Note
                    </label>
                    <input
                      type="text"
                      value={simNote}
                      onChange={(e) => setSimNote(e.target.value)}
                      placeholder="e.g., Signed contract issued, LMIA filed..."
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={simBusy}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors duration-150 cursor-pointer"
                >
                  {simBusy ? 'Updating Real-Time Status...' : 'Publish Simulated Officer Update'}
                </button>
              </form>
            )}

            {/* Quick Document Vault Review Simulator (Hairline Table) */}
            <div className="pt-4 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-900 mb-3">
                Simulate Document Screening Decisions
              </p>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden">
                {documents
                  .filter((d) =>
                    ['International Passport', 'National ID', 'Birth Certificate', 'Police Clearance'].includes(
                      d.docType,
                    ),
                  )
                  .map((docItem) => {
                    const frontThumb = getDocPreviewFromLocal(uid, docItem.id, 'front');
                    const backThumb =
                      docItem.docType === 'National ID'
                        ? getDocPreviewFromLocal(uid, docItem.id, 'back')
                        : null;
                    return (
                      <div
                        key={docItem.id}
                        className="p-3.5 text-xs space-y-2.5 bg-white"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {docItem.docType}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {docItem.status}
                              {docItem.imageDimensions ? ` · ${docItem.imageDimensions}` : ''}
                            </p>
                            {docItem.imageFingerprint && (
                              <p className="font-mono text-[10px] text-slate-500 truncate">
                                {docItem.imageFingerprint}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onSimulateDocReview(
                                  docItem.id,
                                  'Verified',
                                  'Document photo & ID details verified by screening desk.',
                                )
                              }
                              className="min-h-[36px] px-3 py-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md cursor-pointer"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSimulateDocReview(
                                  docItem.id,
                                  'Action Required',
                                  'Photo unclear or cropped—re-upload clear front/back ID image.',
                                )
                              }
                              className="min-h-[36px] px-3 py-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md cursor-pointer"
                            >
                              Flag
                            </button>
                          </div>
                        </div>

                        {(frontThumb || backThumb) && (
                          <div className="flex items-center gap-2">
                            {frontThumb && (
                              <img
                                src={frontThumb}
                                alt={`${docItem.docType} front`}
                                referrerPolicy="no-referrer"
                                className="h-14 w-24 object-cover rounded border border-slate-300"
                              />
                            )}
                            {backThumb && (
                              <img
                                src={backThumb}
                                alt={`${docItem.docType} back`}
                                referrerPolicy="no-referrer"
                                className="h-14 w-24 object-cover rounded border border-slate-300"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
