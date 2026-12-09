import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  Mail,
  MessageCircle,
  Mic,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { ALL_SECTORS, JOBS_CATALOG } from '../data/jobsCatalog';
import { APPLICATION_STAGES } from '../data/visaTemplates';
import { getDocPreviewFromLocal } from '../lib/docImageProcessor';
import {
  adminUpdateApplicantProfile,
  hideOrDeleteJobListing,
  loadAdminWorkspaceRecords,
  logAdminOutreachNote,
  payPassportProcessingFee,
  payStepFeeAndUnlock,
  simulateApplicationStageAdvance,
  simulateDocumentOfficerReview,
  upsertAdminJobListing,
  type AdminApplicantRecord,
} from '../lib/firestoreService';
import { formatKes, sanitizeIdSegment, toKenyanShillings } from '../lib/validation';
import { getVoiceClipFromLocal } from '../lib/voiceAudioStorage';
import type {
  ApplicationStage,
  DocumentStatus,
  FeeCurrency,
  FeeItem,
  JobApplication,
  JobListing,
  JobRegion,
  JobSector,
  TargetRegion,
  VaultDocument,
} from '../types/portal';

type AdminTab = 'applicants' | 'jobs';
type AdminFilter = 'all' | 'missing_id' | 'passport_due' | 'active_cases';

interface AdminDashboardViewProps {
  liveJobs: JobListing[];
}

function normalizeWhatsAppPhone(rawPhone?: string, nationality?: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length >= 9) {
    const code = nationality?.toLowerCase().includes('uganda')
      ? '256'
      : nationality?.toLowerCase().includes('tanzania')
        ? '255'
        : nationality?.toLowerCase().includes('nigeria')
          ? '234'
          : '254';
    return `${code}${digits.slice(1)}`;
  }
  return digits;
}

const EMPTY_JOB_FORM: Omit<JobListing, 'id' | 'status'> = {
  title: '',
  employer: '',
  region: 'Canada',
  country: 'Canada',
  city: '',
  sector: 'Hospitality & Hotel',
  salaryMin: 3500,
  salaryMax: 4400,
  currency: 'CAD',
  salaryLabel: '$3,500 – $4,400 CAD/mo',
  sponsorshipType: 'LMIA Employer Work Permit',
  processingWindow: '4–6 weeks',
  minExperienceYears: 1,
  languageRequirement: 'Conversational English',
  housingIncluded: true,
  flightCovered: false,
  requiredDocs: ['International Passport', 'National ID', 'Birth Certificate'],
  dutiesSummary: '',
  openingsCount: 10,
};

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({ liveJobs }) => {
  const [adminTab, setAdminTab] = useState<AdminTab>('applicants');

  // Applicants state
  const [records, setRecords] = useState<AdminApplicantRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<AdminFilter>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  // Direct Applicant Edit Form state
  const [editingApplicant, setEditingApplicant] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editNationality, setEditNationality] = useState('Kenya');
  const [editRegion, setEditRegion] = useState<TargetRegion>('Canada');
  const [editSector, setEditSector] = useState('Hospitality & Hotel');
  const [editExp, setEditExp] = useState(2);
  const [editIdNum, setEditIdNum] = useState('');
  const [editHasPassport, setEditHasPassport] = useState(true);
  const [editPassportNum, setEditPassportNum] = useState('');
  const [editPassportExp, setEditPassportExp] = useState('');
  const [editLanguages, setEditLanguages] = useState('');

  // WhatsApp & Quick Outreach state
  const [whatsappMsg, setWhatsappMsg] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Jobs Management state
  const [jobSearch, setJobSearch] = useState('');
  const [showJobForm, setShowJobForm] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobForm, setJobForm] = useState<Omit<JobListing, 'id' | 'status'>>(EMPTY_JOB_FORM);
  const [jobBusy, setJobBusy] = useState<string | null>(null);

  const builtInJobIds = useMemo(
    () => new Set(JOBS_CATALOG.map((j) => j.id)),
    [],
  );

  const fetchRecords = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await loadAdminWorkspaceRecords();
      setRecords(data);
      setSelectedUid((prev) =>
        prev && data.some((r) => r.uid === prev) ? prev : data[0]?.uid || null,
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchRecords(false);
  }, [fetchRecords]);

  const kpis = useMemo(() => {
    let totalCases = 0;
    let totalCollectedKes = 0;
    let pendingIdChecks = 0;

    records.forEach((rec) => {
      totalCases += rec.applications.length;
      if (rec.profile.passportFeeStatus === 'Paid') {
        totalCollectedKes += rec.profile.passportFeeAmount || 12500;
      }
      rec.fees
        .filter((f) => f.status === 'Paid')
        .forEach((f) => {
          totalCollectedKes += toKenyanShillings(f.amount, f.currency);
        });
      const idDoc = rec.documents.find((d) => d.docType === 'National ID');
      if (
        !idDoc ||
        idDoc.status === 'Missing' ||
        !idDoc.fileName ||
        !idDoc.backFileName
      ) {
        pendingIdChecks += 1;
      }
    });

    return {
      totalApplicants: records.length,
      totalCases,
      totalCollectedKes,
      pendingIdChecks,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((rec) => {
      const idDoc = rec.documents.find((d) => d.docType === 'National ID');
      const missingId =
        !idDoc ||
        idDoc.status === 'Missing' ||
        !idDoc.fileName ||
        !idDoc.backFileName;
      const passportDue =
        rec.profile.hasPassport === false && rec.profile.passportFeeStatus !== 'Paid';

      if (filter === 'missing_id' && !missingId) return false;
      if (filter === 'passport_due' && !passportDue) return false;
      if (filter === 'active_cases' && rec.applications.length === 0) return false;

      if (!q) return true;
      const appText = rec.applications
        .map((a) => `${a.jobTitle} ${a.caseNumber} ${a.country}`)
        .join(' ')
        .toLowerCase();
      return (
        rec.profile.fullName.toLowerCase().includes(q) ||
        rec.profile.email.toLowerCase().includes(q) ||
        (rec.profile.phone || '').toLowerCase().includes(q) ||
        (rec.profile.nationalIdNumber || '').toLowerCase().includes(q) ||
        appText.includes(q)
      );
    });
  }, [records, filter, searchTerm]);

  const selectedRecord =
    records.find((r) => r.uid === selectedUid) || filteredRecords[0] || null;

  const activeApp: JobApplication | null =
    selectedRecord?.applications[0] || null;

  const pendingStepFee: FeeItem | null = useMemo(() => {
    if (!selectedRecord || !activeApp) return null;
    return (
      selectedRecord.fees.find(
        (f) => f.applicationId === activeApp.id && f.status === 'Pending',
      ) || null
    );
  }, [selectedRecord, activeApp]);

  const openEditApplicantPanel = (rec: AdminApplicantRecord) => {
    setEditName(rec.profile.fullName || '');
    setEditPhone(rec.profile.phone || '');
    setEditNationality(rec.profile.nationality || 'Kenya');
    setEditRegion(rec.profile.targetRegion || 'Canada');
    setEditSector(rec.profile.primarySector || 'Hospitality & Hotel');
    setEditExp(rec.profile.experienceYears ?? 2);
    setEditIdNum(rec.profile.nationalIdNumber || '');
    setEditHasPassport(rec.profile.hasPassport ?? Boolean(rec.profile.passportNumber));
    setEditPassportNum(rec.profile.passportNumber || '');
    setEditPassportExp(rec.profile.passportExpiry || '');
    setEditLanguages(rec.profile.languages || 'English (Fluent)');
    setEditingApplicant(true);
  };

  const handleSaveApplicantDirectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setActionBusy('save_profile');
    setFeedbackBanner(null);
    try {
      await adminUpdateApplicantProfile(selectedRecord.uid, {
        fullName: editName,
        phone: editPhone,
        nationality: editNationality,
        targetRegion: editRegion,
        primarySector: editSector,
        experienceYears: Number(editExp),
        nationalIdNumber: editIdNum,
        hasPassport: editHasPassport,
        passportNumber: editHasPassport ? editPassportNum : '',
        passportExpiry: editHasPassport ? editPassportExp : '',
        languages: editLanguages,
      });
      setEditingApplicant(false);
      setFeedbackBanner(`Updated profile info for ${editName}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const buildTemplateMessage = useCallback(
    (
      kind: 'missing_id' | 'step_fee' | 'passport_fee' | 'stage_update' | 'voice_retake',
      rec: AdminApplicantRecord,
    ) => {
      const firstName = rec.profile.fullName?.split(' ')[0] || 'Applicant';
      const primaryApp = rec.applications[0];
      const nextPendingFee = primaryApp
        ? rec.fees.find(
            (f) => f.applicationId === primaryApp.id && f.status === 'Pending',
          )
        : null;

      if (kind === 'missing_id') {
        return `Hello ${firstName}, this is DiasporaPath Nairobi Verification Desk. To avoid fraud and approve your profile, please upload clear Front and Back photos of your National ID Card in your portal today.`;
      }
      if (kind === 'passport_fee') {
        return `Hello ${firstName}, your DiasporaPath profile is marked as awaiting a passport. Please pay the KSh 12,500 eCitizen passport processing fee in your portal so our team can submit your passport filing immediately.`;
      }
      if (kind === 'voice_retake') {
        return `Hello ${firstName}, please complete or re-record your short Language Fluency & Voice Motivation audio on DiasporaPath explaining why you need the overseas job.`;
      }
      if (kind === 'step_fee') {
        const feeText = nextPendingFee
          ? `${formatKes(nextPendingFee.amount, nextPendingFee.currency)} (${nextPendingFee.feeLabel})`
          : 'your next milestone step fee';
        return `Hello ${firstName}, your guided application${primaryApp ? ` for ${primaryApp.jobTitle} (${primaryApp.caseNumber})` : ''} is ready for ${feeText}. Pay via M-Pesa/Card in your DiasporaPath dashboard to unlock the next step.`;
      }
      return `Hello ${firstName}, update from DiasporaPath: your application${primaryApp ? ` for ${primaryApp.jobTitle} (${primaryApp.caseNumber}) is currently at "${primaryApp.stage}" (${primaryApp.progressPercent}% complete)` : ' is active'}. Check your portal for next instructions.`;
    },
    [],
  );

  useEffect(() => {
    if (selectedRecord) {
      setEditingApplicant(false);
      const idDoc = selectedRecord.documents.find((d) => d.docType === 'National ID');
      const needsId =
        !idDoc || idDoc.status === 'Missing' || !idDoc.fileName || !idDoc.backFileName;
      const defaultKind = needsId
        ? 'missing_id'
        : selectedRecord.profile.hasPassport === false &&
            selectedRecord.profile.passportFeeStatus !== 'Paid'
          ? 'passport_fee'
          : 'step_fee';
      setWhatsappMsg(buildTemplateMessage(defaultKind, selectedRecord));
    }
  }, [selectedRecord, buildTemplateMessage]);

  const handleCopyMessage = async () => {
    if (!whatsappMsg.trim()) return;
    try {
      await navigator.clipboard.writeText(whatsappMsg);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 1800);
    } catch {
      setFeedbackBanner('Copy failed — select and copy text from the box manually.');
    }
  };

  const handleLogOutreach = async (channel: 'WhatsApp' | 'Phone Call' | 'Email') => {
    if (!selectedRecord || !activeApp) return;
    setActionBusy(`log_${channel}`);
    setFeedbackBanner(null);
    try {
      await logAdminOutreachNote(
        selectedRecord.uid,
        activeApp,
        channel,
        whatsappMsg.trim() || `${channel} follow-up completed by Admin Desk.`,
      );
      setFeedbackBanner(`Logged ${channel} outreach to ${activeApp.caseNumber}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickDocDecision = async (
    docItem: VaultDocument,
    status: DocumentStatus,
    note: string,
  ) => {
    if (!selectedRecord) return;
    setActionBusy(`doc_${docItem.id}`);
    setFeedbackBanner(null);
    try {
      await simulateDocumentOfficerReview(selectedRecord.uid, docItem.id, status, note);
      setFeedbackBanner(`${docItem.title} marked as ${status}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickVoiceReview = async (
    voiceStatus: 'Approved' | 'Retake Requested',
  ) => {
    if (!selectedRecord) return;
    setActionBusy(`voice_${voiceStatus}`);
    setFeedbackBanner(null);
    try {
      await adminUpdateApplicantProfile(selectedRecord.uid, {
        voiceReviewStatus: voiceStatus,
      });
      setFeedbackBanner(`Voice & language fluency marked as ${voiceStatus}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickStageAdvance = async (targetStage: ApplicationStage) => {
    if (!selectedRecord || !activeApp) return;
    setActionBusy('advance_stage');
    setFeedbackBanner(null);
    try {
      await simulateApplicationStageAdvance(
        selectedRecord.uid,
        activeApp,
        targetStage,
        `Admin Desk advanced case to ${targetStage}.`,
      );
      setFeedbackBanner(`Case ${activeApp.caseNumber} moved to ${targetStage}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickMarkStepFeePaid = async (fee: FeeItem) => {
    if (!selectedRecord || !activeApp) return;
    setActionBusy(`fee_${fee.id}`);
    setFeedbackBanner(null);
    try {
      const refCode = `ADM-${fee.stepNumber}-${Math.floor(10000 + Math.random() * 90000)}`;
      await payStepFeeAndUnlock(selectedRecord.uid, activeApp, fee, refCode);
      setFeedbackBanner(`Step ${fee.stepNumber} fee marked Paid (${refCode}).`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickMarkPassportPaid = async () => {
    if (!selectedRecord) return;
    setActionBusy('passport_fee');
    setFeedbackBanner(null);
    try {
      const refCode = `ADM-PASS-${Math.floor(10000 + Math.random() * 90000)}`;
      await payPassportProcessingFee(selectedRecord.uid, refCode);
      setFeedbackBanner(`Passport fee (KSh 12,500) marked Paid (${refCode}).`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  // --- Job CRUD Handlers ---
  const openCreateJobForm = () => {
    setEditingJobId(null);
    setJobForm(EMPTY_JOB_FORM);
    setShowJobForm(true);
  };

  const openEditJobForm = (job: JobListing) => {
    setEditingJobId(job.id);
    setJobForm({
      title: job.title,
      employer: job.employer,
      region: job.region,
      country: job.country,
      city: job.city,
      sector: job.sector,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      currency: job.currency,
      salaryLabel: job.salaryLabel,
      sponsorshipType: job.sponsorshipType,
      processingWindow: job.processingWindow,
      minExperienceYears: job.minExperienceYears,
      languageRequirement: job.languageRequirement,
      housingIncluded: job.housingIncluded,
      flightCovered: job.flightCovered,
      requiredDocs: job.requiredDocs,
      dutiesSummary: job.dutiesSummary,
      openingsCount: job.openingsCount,
    });
    setShowJobForm(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setJobBusy('save_job');
    setFeedbackBanner(null);
    try {
      const id =
        editingJobId ||
        sanitizeIdSegment(`job_adm_${Date.now().toString(36)}`);
      const currencySymbol =
        jobForm.currency === 'EUR'
          ? '€'
          : jobForm.currency === 'KES'
            ? 'KSh '
            : '$';
      const autoLabel =
        jobForm.salaryLabel.trim() ||
        `${currencySymbol}${jobForm.salaryMin.toLocaleString()} – ${currencySymbol}${jobForm.salaryMax.toLocaleString()} ${jobForm.currency}/mo`;

      await upsertAdminJobListing(
        {
          id,
          ...jobForm,
          salaryLabel: autoLabel,
        },
        Boolean(editingJobId),
      );
      setShowJobForm(false);
      setEditingJobId(null);
      setFeedbackBanner(
        editingJobId
          ? `Updated job listing "${jobForm.title}". Live for all applicants.`
          : `Published new job "${jobForm.title}" across the portal.`,
      );
    } finally {
      setJobBusy(null);
    }
  };

  const handleDeleteJob = async (job: JobListing) => {
    setJobBusy(`del_${job.id}`);
    setFeedbackBanner(null);
    try {
      const isBuiltIn = builtInJobIds.has(job.id);
      await hideOrDeleteJobListing(job, isBuiltIn);
      setFeedbackBanner(`Removed "${job.title}" from the live job directory.`);
    } finally {
      setJobBusy(null);
    }
  };

  const filteredLiveJobs = useMemo(() => {
    const q = jobSearch.trim().toLowerCase();
    if (!q) return liveJobs;
    return liveJobs.filter(
      (j) =>
        j.title.toLowerCase().includes(q) ||
        j.employer.toLowerCase().includes(q) ||
        j.country.toLowerCase().includes(q) ||
        j.sector.toLowerCase().includes(q),
    );
  }, [liveJobs, jobSearch]);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Loading Admin Desk workspace...
      </div>
    );
  }

  const normalizedPhone = normalizeWhatsAppPhone(
    selectedRecord?.profile.phone,
    selectedRecord?.profile.nationality,
  );
  const waUrl = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(whatsappMsg)}`
    : '';
  const emailSubject = encodeURIComponent(
    `DiasporaPath Update${activeApp ? ` — ${activeApp.caseNumber}` : ''}`,
  );
  const emailBody = encodeURIComponent(whatsappMsg);
  const mailtoUrl = selectedRecord?.profile.email
    ? `mailto:${selectedRecord.profile.email}?subject=${emailSubject}&body=${emailBody}`
    : '';
  const telUrl = selectedRecord?.profile.phone
    ? `tel:${selectedRecord.profile.phone.replace(/\s+/g, '')}`
    : '';

  const localVoiceClip = selectedRecord
    ? getVoiceClipFromLocal(selectedRecord.uid)
    : null;

  return (
    <div className="space-y-6">
      {/* Top Solid Admin KPI Strip — Hairline Divided */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="bg-slate-900 text-white p-5">
          <p className="text-xs text-slate-300">Registered Applicants</p>
          <p className="font-mono text-2xl font-bold tabular-nums mt-1">
            {kpis.totalApplicants}
          </p>
        </div>
        <div className="bg-[#064E3B] text-white p-5">
          <p className="text-xs text-emerald-200">Total KSh Collected</p>
          <p className="font-mono text-2xl font-bold tabular-nums mt-1">
            {formatKes(kpis.totalCollectedKes)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Live Job Openings</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {liveJobs.length}
          </p>
        </div>
        <div className="bg-amber-50 p-5">
          <p className="text-xs text-amber-900 font-medium">Missing ID Card Photos</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {kpis.pendingIdChecks}
          </p>
        </div>
      </section>

      {/* Admin Desk Mode Switch: Applicants & Quick Actions vs Manage Overseas Jobs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-lg gap-1">
          <button
            type="button"
            onClick={() => setAdminTab('applicants')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              adminTab === 'applicants'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Applicants &amp; WhatsApp Desk ({records.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('jobs')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              adminTab === 'jobs'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Manage Jobs: Add, Edit &amp; Delete ({liveJobs.length})</span>
          </button>
        </div>

        {adminTab === 'jobs' && (
          <button
            type="button"
            onClick={openCreateJobForm}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Job Opening</span>
          </button>
        )}
      </div>

      {feedbackBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedbackBanner}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-emerald-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: APPLICANTS & QUICK ACTIONS + DIRECT EDITING */}
      {adminTab === 'applicants' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left 4 Cols: Applicant Directory & Search */}
          <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Applicant Desk Queue
                </h2>
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void fetchRecords(true)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  />
                  <span>Refresh</span>
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search name, phone, ID, case..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'missing_id', label: 'No ID Photos' },
                  { id: 'passport_due', label: 'Passport Due' },
                  { id: 'active_cases', label: 'With Jobs' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id as AdminFilter)}
                    className={`min-h-[34px] px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === tab.id
                        ? 'bg-white text-slate-900 border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-200 max-h-[580px] overflow-y-auto">
              {filteredRecords.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No applicants match the current filter.
                </div>
              ) : (
                filteredRecords.map((rec) => {
                  const isSelected = selectedRecord?.uid === rec.uid;
                  const idDoc = rec.documents.find((d) => d.docType === 'National ID');
                  const idPhotosOk =
                    Boolean(idDoc?.fileName) && Boolean(idDoc?.backFileName);
                  const firstApp = rec.applications[0];
                  return (
                    <button
                      key={rec.uid}
                      type="button"
                      onClick={() => setSelectedUid(rec.uid)}
                      className={`w-full text-left p-4 transition-colors duration-150 cursor-pointer block ${
                        isSelected ? 'bg-emerald-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {rec.profile.fullName}
                          </p>
                          <p className="font-mono text-[11px] text-slate-600 truncate tabular-nums">
                            {rec.profile.phone || 'No phone'} · {rec.profile.nationality}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap ${
                            idPhotosOk ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {idPhotosOk ? 'ID Photos OK' : 'ID Missing'}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate">
                          {firstApp ? firstApp.jobTitle : 'No active job yet'}
                        </span>
                        <span className="font-mono tabular-nums shrink-0 ml-2">
                          {rec.profile.voiceRecordedAt ? 'Voice OK' : 'No voice'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right 8 Cols: Selected Applicant Quick Actions Console */}
          {selectedRecord ? (
            <div className="xl:col-span-8 space-y-6">
              {/* Applicant Identity Summary Card + Edit Info Toggle */}
              <section className="bg-slate-900 text-white border border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-emerald-400">
                      Selected Applicant · {selectedRecord.profile.targetRegion} Track
                    </p>
                    <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                      {selectedRecord.profile.fullName}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">
                      {selectedRecord.profile.email} ·{' '}
                      <span className="font-mono tabular-nums">
                        {selectedRecord.profile.phone || 'Phone missing'}
                      </span>{' '}
                      · ID #:{' '}
                      <span className="font-mono tabular-nums">
                        {selectedRecord.profile.nationalIdNumber || 'Not entered'}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] text-slate-400">Passport Status</p>
                      <p className="text-xs font-semibold text-white mt-0.5">
                        {selectedRecord.profile.hasPassport
                          ? `Valid (${selectedRecord.profile.passportNumber || 'Entered'})`
                          : `No Passport · Fee ${selectedRecord.profile.passportFeeStatus || 'Pending'}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        editingApplicant
                          ? setEditingApplicant(false)
                          : openEditApplicantPanel(selectedRecord)
                      }
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{editingApplicant ? 'Close Editor' : 'Edit Applicant Info'}</span>
                    </button>
                  </div>
                </div>

                {/* 1-Tap Direct Communication Links */}
                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-800">
                  {waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Text via WhatsApp</span>
                    </a>
                  ) : (
                    <span className="text-xs text-amber-300">
                      No phone number saved for WhatsApp
                    </span>
                  )}

                  {telUrl && (
                    <a
                      href={telUrl}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg whitespace-nowrap shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call</span>
                    </a>
                  )}

                  {mailtoUrl && (
                    <a
                      href={mailtoUrl}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg whitespace-nowrap shrink-0"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send Email</span>
                    </a>
                  )}

                  {selectedRecord.profile.hasPassport === false &&
                    selectedRecord.profile.passportFeeStatus !== 'Paid' && (
                      <button
                        type="button"
                        disabled={actionBusy === 'passport_fee'}
                        onClick={() => void handleQuickMarkPassportPaid()}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>
                          {actionBusy === 'passport_fee'
                            ? 'Confirming...'
                            : 'Mark KSh 12,500 Passport Fee Paid'}
                        </span>
                      </button>
                    )}
                </div>
              </section>

              {/* Direct Applicant Info Editor */}
              {editingApplicant && (
                <form
                  onSubmit={handleSaveApplicantDirectEdit}
                  className="bg-white border border-emerald-600 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Edit Applicant Info Directly
                    </h4>
                    <span className="text-[11px] text-slate-500">
                      Saves directly to applicant profile
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Full Legal Name
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        WhatsApp / Phone
                      </label>
                      <input
                        type="text"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Nationality
                      </label>
                      <input
                        type="text"
                        required
                        value={editNationality}
                        onChange={(e) => setEditNationality(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        National ID Number
                      </label>
                      <input
                        type="text"
                        value={editIdNum}
                        onChange={(e) => setEditIdNum(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Target Region
                      </label>
                      <select
                        value={editRegion}
                        onChange={(e) => setEditRegion(e.target.value as TargetRegion)}
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md"
                      >
                        <option value="Canada">Canada</option>
                        <option value="Europe">Europe</option>
                        <option value="Gulf">Gulf</option>
                        <option value="All">All</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Primary Work Sector
                      </label>
                      <select
                        value={editSector}
                        onChange={(e) => setEditSector(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md"
                      >
                        {ALL_SECTORS.filter((s) => s !== 'All Sectors').map((sec) => (
                          <option key={sec} value={sec}>
                            {sec}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Years Experience
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={editExp}
                        onChange={(e) => setEditExp(Number(e.target.value))}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Spoken Languages
                      </label>
                      <input
                        type="text"
                        value={editLanguages}
                        onChange={(e) => setEditLanguages(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Valid Passport?
                      </label>
                      <select
                        value={editHasPassport ? 'yes' : 'no'}
                        onChange={(e) => setEditHasPassport(e.target.value === 'yes')}
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md"
                      >
                        <option value="yes">Yes, Valid Passport</option>
                        <option value="no">No Passport Yet</option>
                      </select>
                    </div>
                    {editHasPassport && (
                      <>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">
                            Passport Number
                          </label>
                          <input
                            type="text"
                            value={editPassportNum}
                            onChange={(e) => setEditPassportNum(e.target.value)}
                            className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">
                            Passport Expiry
                          </label>
                          <input
                            type="date"
                            value={editPassportExp}
                            onChange={(e) => setEditPassportExp(e.target.value)}
                            className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingApplicant(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={actionBusy === 'save_profile'}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        {actionBusy === 'save_profile'
                          ? 'Saving...'
                          : 'Save Applicant Changes'}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* Language Fluency & Recorded Audio Motivation Check */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Mic className="w-4 h-4 text-emerald-600" />
                      <span>Language Fluency &amp; Voice Job Motivation Check</span>
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {selectedRecord.profile.fluencyLanguage
                        ? `Tested: ${selectedRecord.profile.fluencyLanguage} · Score: ${selectedRecord.profile.fluencyScore ?? 0}% (${selectedRecord.profile.fluencyLevel || 'Pending'}) · Review: ${selectedRecord.profile.voiceReviewStatus || 'Submitted'}`
                        : 'Applicant has not completed the Language Fluency & Audio Recording test yet.'}
                    </p>
                  </div>

                  {selectedRecord.profile.voiceRecordedAt && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={actionBusy === 'voice_Approved'}
                        onClick={() => void handleQuickVoiceReview('Approved')}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                      >
                        Approve Fluency
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy === 'voice_Retake Requested'}
                        onClick={() => void handleQuickVoiceReview('Retake Requested')}
                        className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg cursor-pointer"
                      >
                        Request Retake
                      </button>
                    </div>
                  )}
                </div>

                {selectedRecord.profile.voiceStatementSummary && (
                  <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <strong>Spoken Summary:</strong> {selectedRecord.profile.voiceStatementSummary}{' '}
                    {selectedRecord.profile.voiceAudioDurationSec
                      ? `(${selectedRecord.profile.voiceAudioDurationSec}s · ${selectedRecord.profile.voiceAudioSizeLabel || ''})`
                      : ''}
                  </p>
                )}

                {localVoiceClip && (
                  <div className="pt-1">
                    <audio controls src={localVoiceClip.dataUrl} className="w-full h-10" />
                  </div>
                )}
              </section>

              {/* Quick WhatsApp Message Templates & Audit Log Composer */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-emerald-600" />
                      <span>Quick WhatsApp &amp; Follow-Up Actions</span>
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pick a quick template below, customize if needed, and launch WhatsApp directly to {selectedRecord.profile.phone || 'applicant'}.
                    </p>
                  </div>
                  {normalizedPhone && (
                    <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      +{normalizedPhone}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'missing_id', label: 'Request ID Front/Back Photos' },
                    { id: 'voice_retake', label: 'Request Audio Fluency Test' },
                    { id: 'step_fee', label: 'Remind Step Fee (KSh)' },
                    { id: 'passport_fee', label: 'Remind Passport Fee (KSh 12,500)' },
                    { id: 'stage_update', label: 'Send Stage Status Update' },
                  ].map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        setWhatsappMsg(
                          buildTemplateMessage(
                            tpl.id as
                              | 'missing_id'
                              | 'voice_retake'
                              | 'step_fee'
                              | 'passport_fee'
                              | 'stage_update',
                            selectedRecord,
                          ),
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  value={whatsappMsg}
                  onChange={(e) => setWhatsappMsg(e.target.value)}
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 leading-relaxed"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Open WhatsApp Chat</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyMessage()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedMsg ? 'Copied Message' : 'Copy Text'}</span>
                    </button>
                  </div>

                  {activeApp && (
                    <button
                      type="button"
                      disabled={actionBusy === 'log_WhatsApp'}
                      onClick={() => void handleLogOutreach('WhatsApp')}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      {actionBusy === 'log_WhatsApp'
                        ? 'Saving Audit...'
                        : 'Log WhatsApp Outreach on Case'}
                    </button>
                  )}
                </div>
              </section>

              {/* Quick Case Stage & Payment Controls */}
              {activeApp && (
                <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900">
                        Active Case Controls: {activeApp.jobTitle} ({activeApp.caseNumber})
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Stage: <strong className="text-slate-800">{activeApp.stage}</strong> ·{' '}
                        {activeApp.progressPercent}% Complete
                      </p>
                    </div>
                    {pendingStepFee && (
                      <button
                        type="button"
                        disabled={actionBusy === `fee_${pendingStepFee.id}`}
                        onClick={() => void handleQuickMarkStepFeePaid(pendingStepFee)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>
                          Mark Step {pendingStepFee.stepNumber} Paid (
                          {formatKes(pendingStepFee.amount, pendingStepFee.currency)})
                        </span>
                      </button>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-slate-500 mb-2">
                      1-Click Stage Progression
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {APPLICATION_STAGES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={
                            actionBusy === 'advance_stage' ||
                            activeApp.stage === st ||
                            activeApp.stage === 'Arrived & Settled'
                          }
                          onClick={() => void handleQuickStageAdvance(st)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            activeApp.stage === st
                              ? 'bg-[#064E3B] text-white border-emerald-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Quick Anti-Fraud Document Photo Inspection & Verify/Flag */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h4 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Anti-Fraud Document &amp; National ID Inspection</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedRecord.documents
                    .filter((d) =>
                      [
                        'National ID',
                        'International Passport',
                        'Birth Certificate',
                        'Police Clearance',
                      ].includes(d.docType),
                    )
                    .map((docItem) => {
                      const frontThumb = getDocPreviewFromLocal(
                        selectedRecord.uid,
                        docItem.id,
                        'front',
                      );
                      const backThumb =
                        docItem.docType === 'National ID'
                          ? getDocPreviewFromLocal(selectedRecord.uid, docItem.id, 'back')
                          : null;

                      return (
                        <div
                          key={docItem.id}
                          className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900">
                                {docItem.docType}
                              </p>
                              <p className="text-[11px] text-slate-600">
                                Status:{' '}
                                <span className="font-semibold text-slate-900">
                                  {docItem.status}
                                </span>
                                {docItem.referenceNumber
                                  ? ` · #${docItem.referenceNumber}`
                                  : ''}
                              </p>
                              {docItem.fileName && (
                                <p className="font-mono text-[10px] text-slate-500 truncate mt-0.5">
                                  Front: {docItem.fileName}
                                  {docItem.backFileName
                                    ? ` · Back: ${docItem.backFileName}`
                                    : ''}
                                </p>
                              )}
                              {docItem.imageFingerprint && (
                                <p className="font-mono text-[10px] text-slate-500 truncate">
                                  {docItem.imageDimensions || ''} ·{' '}
                                  {docItem.imageFingerprint}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={actionBusy === `doc_${docItem.id}`}
                                onClick={() =>
                                  void handleQuickDocDecision(
                                    docItem,
                                    'Verified',
                                    'Verified by Admin Desk anti-fraud review.',
                                  )
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded cursor-pointer"
                              >
                                Verify
                              </button>
                              <button
                                type="button"
                                disabled={actionBusy === `doc_${docItem.id}`}
                                onClick={() =>
                                  void handleQuickDocDecision(
                                    docItem,
                                    'Action Required',
                                    'Flagged by Admin Desk — re-upload clear photo.',
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded cursor-pointer"
                              >
                                <ShieldAlert className="w-3 h-3" />
                                <span>Flag</span>
                              </button>
                            </div>
                          </div>

                          {(frontThumb || backThumb) && (
                            <div className="flex items-center gap-2 pt-1">
                              {frontThumb && (
                                <img
                                  src={frontThumb}
                                  alt={`${docItem.docType} front`}
                                  className="h-14 w-24 object-cover rounded border border-slate-300"
                                />
                              )}
                              {backThumb && (
                                <img
                                  src={backThumb}
                                  alt={`${docItem.docType} back`}
                                  className="h-14 w-24 object-cover rounded border border-slate-300"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </section>
            </div>
          ) : (
            <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Select an applicant on the left to inspect ID photos, fees, and quick WhatsApp actions.
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MANAGE OVERSEAS JOBS (ADD NEW, EDIT, DELETE) */}
      {adminTab === 'jobs' && (
        <div className="space-y-6">
          {showJobForm && (
            <form
              onSubmit={handleSaveJob}
              className="bg-white border border-emerald-600 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="font-display text-base font-bold text-slate-900">
                  {editingJobId ? 'Edit Overseas Job Listing' : 'Add New Overseas Job Opening'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowJobForm(false);
                    setEditingJobId(null);
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Job Title
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={jobForm.title}
                    onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                    placeholder="e.g., Hotel Security Guard"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Employer / Hiring Company
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={jobForm.employer}
                    onChange={(e) => setJobForm({ ...jobForm, employer: e.target.value })}
                    placeholder="e.g., Maple Shield Hospitality"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Region
                  </label>
                  <select
                    value={jobForm.region}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, region: e.target.value as JobRegion })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Canada">Canada</option>
                    <option value="Europe">Europe</option>
                    <option value="Gulf">Gulf</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Sector
                  </label>
                  <select
                    value={jobForm.sector}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, sector: e.target.value as JobSector })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {ALL_SECTORS.filter((s) => s !== 'All Sectors').map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    required
                    value={jobForm.country}
                    onChange={(e) => setJobForm({ ...jobForm, country: e.target.value })}
                    placeholder="e.g., Canada / Ireland / UAE"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={jobForm.city}
                    onChange={(e) => setJobForm({ ...jobForm, city: e.target.value })}
                    placeholder="e.g., Vancouver, BC"
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Salary Currency &amp; Min / Max
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <select
                      value={jobForm.currency}
                      onChange={(e) =>
                        setJobForm({
                          ...jobForm,
                          currency: e.target.value as FeeCurrency,
                        })
                      }
                      className="px-2 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="CAD">CAD</option>
                      <option value="EUR">EUR</option>
                      <option value="USD">USD</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={jobForm.salaryMin}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, salaryMin: Number(e.target.value) })
                      }
                      className="px-2 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                    <input
                      type="number"
                      min={0}
                      value={jobForm.salaryMax}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, salaryMax: Number(e.target.value) })
                      }
                      className="px-2 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Display Salary Label
                  </label>
                  <input
                    type="text"
                    required
                    value={jobForm.salaryLabel}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, salaryLabel: e.target.value })
                    }
                    placeholder="$3,800 – $4,500 CAD/mo"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Language Requirement
                  </label>
                  <input
                    type="text"
                    value={jobForm.languageRequirement}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, languageRequirement: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Min Experience (Years) &amp; Openings
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={jobForm.minExperienceYears}
                      onChange={(e) =>
                        setJobForm({
                          ...jobForm,
                          minExperienceYears: Number(e.target.value),
                        })
                      }
                      className="px-2.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={jobForm.openingsCount}
                      onChange={(e) =>
                        setJobForm({
                          ...jobForm,
                          openingsCount: Number(e.target.value),
                        })
                      }
                      className="px-2.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-4 pt-5">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={jobForm.housingIncluded}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, housingIncluded: e.target.checked })
                      }
                    />
                    <span>Housing Included</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={jobForm.flightCovered}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, flightCovered: e.target.checked })
                      }
                    />
                    <span>Flight Covered</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Duties Summary
                </label>
                <textarea
                  rows={2}
                  required
                  value={jobForm.dutiesSummary}
                  onChange={(e) =>
                    setJobForm({ ...jobForm, dutiesSummary: e.target.value })
                  }
                  placeholder="Describe daily tasks, shift expectations, and worker perks..."
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={jobBusy === 'save_job'}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {jobBusy === 'save_job'
                      ? 'Saving Job...'
                      : editingJobId
                        ? 'Save Job Updates'
                        : 'Publish New Job'}
                  </span>
                </button>
              </div>
            </form>
          )}

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Live Overseas Job Directory ({filteredLiveJobs.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Create, edit, or delete vacancies here — changes apply live across Dashboard &amp; Jobs Directory.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder="Search jobs..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-200 max-h-[560px] overflow-y-auto">
              {filteredLiveJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {job.title}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {job.employer} · {job.city}, {job.country} · {job.sector} ·{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {job.salaryLabel}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditJobForm(job)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={jobBusy === `del_${job.id}`}
                      onClick={() => void handleDeleteJob(job)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {jobBusy === `del_${job.id}` ? 'Deleting...' : 'Delete'}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
