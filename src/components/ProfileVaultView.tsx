import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileWarning,
  Save,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { ALL_SECTORS } from '../data/jobsCatalog';
import { CORE_VAULT_DOCUMENTS } from '../data/visaTemplates';
import {
  getDocPreviewFromLocal,
  processDocumentImage,
  saveDocPreviewToLocal,
  type ProcessedDocImage,
} from '../lib/docImageProcessor';
import type {
  DocumentStatus,
  TargetRegion,
  UserProfile,
  VaultDocument,
} from '../types/portal';

interface ProfileVaultViewProps {
  uid: string;
  profile: UserProfile | null;
  documents: VaultDocument[];
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onPayPassportFee: () => Promise<void>;
  onUploadDocument: (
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
}

const AFRICAN_COUNTRIES = [
  'Kenya',
  'Uganda',
  'Tanzania',
  'Nigeria',
  'Ghana',
  'South Africa',
  'Ethiopia',
  'Cameroon',
  'Zimbabwe',
  'Zambia',
  'Rwanda',
  'Senegal',
  'Morocco',
  'Egypt',
  'Other',
];

export const ProfileVaultView: React.FC<ProfileVaultViewProps> = ({
  uid,
  profile,
  documents,
  onSaveProfile,
  onPayPassportFee,
  onUploadDocument,
}) => {
  const [fullName, setFullName] = useState('');
  const [nationality, setNationality] = useState('Kenya');
  const [phone, setPhone] = useState('');
  const [targetRegion, setTargetRegion] = useState<TargetRegion>('Canada');
  const [primarySector, setPrimarySector] = useState('Hospitality & Hotel');
  const [experienceYears, setExperienceYears] = useState(2);
  const [hasPassport, setHasPassport] = useState(true);
  const [passportNumber, setPassportNumber] = useState('');
  const [passportExpiry, setPassportExpiry] = useState('');
  const [payingPassportFee, setPayingPassportFee] = useState(false);
  const [nationalIdNumber, setNationalIdNumber] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  const [languages, setLanguages] = useState('');
  const [skillsSummary, setSkillsSummary] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  // Active document upload modal/inline editor
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [docRefInput, setDocRefInput] = useState('');
  const [docIssueInput, setDocIssueInput] = useState('');
  const [docExpiryInput, setDocExpiryInput] = useState('');
  const [frontImage, setFrontImage] = useState<ProcessedDocImage | null>(null);
  const [backImage, setBackImage] = useState<ProcessedDocImage | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [docBusy, setDocBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setNationality(profile.nationality || 'Kenya');
      setPhone(profile.phone || '');
      setTargetRegion(profile.targetRegion || 'Canada');
      setPrimarySector(profile.primarySector || 'Hospitality & Hotel');
      setExperienceYears(profile.experienceYears ?? 2);
      setHasPassport(profile.hasPassport ?? Boolean(profile.passportNumber));
      setPassportNumber(profile.passportNumber || '');
      setPassportExpiry(profile.passportExpiry || '');
      setNationalIdNumber(profile.nationalIdNumber || '');
      setEducationLevel(profile.educationLevel || 'Secondary / Vocational Diploma');
      setLanguages(profile.languages || 'English (Fluent)');
      setSkillsSummary(profile.skillsSummary || '');
      setEmergencyContactName(profile.emergencyContactName || '');
      setEmergencyContactPhone(profile.emergencyContactPhone || '');
    }
  }, [profile]);

  useEffect(() => {
    const idDoc = documents.find((d) => d.docType === 'National ID');
    if (
      idDoc &&
      (idDoc.status === 'Missing' || !idDoc.fileName || !idDoc.backFileName) &&
      editingDocId === null
    ) {
      setEditingDocId(idDoc.id);
      setDocRefInput(idDoc.referenceNumber || profile?.nationalIdNumber || '');
    }
  }, [documents, profile?.nationalIdNumber, editingDocId]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSavedMsg(false);
    try {
      const nextFeeStatus =
        profile?.passportFeeStatus === 'Paid'
          ? 'Paid'
          : hasPassport
            ? 'Not Needed'
            : 'Pending';
      await onSaveProfile({
        fullName,
        email: profile?.email || '',
        nationality,
        phone,
        targetRegion,
        primarySector,
        experienceYears: Number(experienceYears),
        hasPassport,
        passportFeeStatus: nextFeeStatus,
        passportFeeAmount: hasPassport ? 0 : 12500,
        passportNumber: hasPassport ? passportNumber : '',
        passportExpiry: hasPassport ? passportExpiry : '',
        nationalIdNumber,
        educationLevel,
        languages,
        skillsSummary,
        emergencyContactName,
        emergencyContactPhone,
        relocationFormCompleted: true,
      });
      setProfileSavedMsg(true);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePayPassportFeeClick = async () => {
    setPayingPassportFee(true);
    try {
      await onPayPassportFee();
    } finally {
      setPayingPassportFee(false);
    }
  };

  const openDocEditor = (docItem: VaultDocument) => {
    setEditingDocId(docItem.id);
    setDocRefInput(docItem.referenceNumber || '');
    setDocIssueInput(docItem.issueDate || '');
    setDocExpiryInput(docItem.expiryDate || '');
    setFrontImage(null);
    setBackImage(null);
    setDocError(null);
  };

  const handleImagePick = async (
    file: File | undefined,
    docId: string,
    side: 'front' | 'back',
    setter: (img: ProcessedDocImage | null) => void,
  ) => {
    if (!file) return;
    setDocError(null);
    try {
      const processed = await processDocumentImage(file);
      saveDocPreviewToLocal(uid, docId, side, processed.previewDataUrl);
      setter(processed);
    } catch (err) {
      setter(null);
      setDocError(
        err instanceof Error ? err.message : 'Unable to process image file.',
      );
    }
  };

  const handleDocSubmit = async (e: React.FormEvent, docItem: VaultDocument) => {
    e.preventDefault();
    setDocError(null);
    const isNationalId = docItem.docType === 'National ID';
    const existingFrontPreview = getDocPreviewFromLocal(uid, docItem.id, 'front');
    const existingBackPreview = getDocPreviewFromLocal(uid, docItem.id, 'back');

    if (!frontImage && !(docItem.fileName && existingFrontPreview)) {
      setDocError(
        `Select a genuine JPG or PNG photo of your ${docItem.title} before submitting.`,
      );
      return;
    }

    if (
      isNationalId &&
      !backImage &&
      !(docItem.backFileName && existingBackPreview)
    ) {
      setDocError(
        'National ID requires clear photos of BOTH Front and Back sides to block fraudsters.',
      );
      return;
    }

    setDocBusy(true);
    try {
      await onUploadDocument(docItem.id, {
        title: docItem.title,
        referenceNumber: docRefInput.trim(),
        issueDate: docIssueInput,
        expiryDate: docExpiryInput,
        fileName: frontImage?.fileName || docItem.fileName || '',
        fileSizeLabel: frontImage?.fileSizeLabel || docItem.fileSizeLabel || '',
        backFileName: isNationalId
          ? backImage?.fileName || docItem.backFileName || ''
          : docItem.backFileName || '',
        backFileSizeLabel: isNationalId
          ? backImage?.fileSizeLabel || docItem.backFileSizeLabel || ''
          : docItem.backFileSizeLabel || '',
        imageDimensions: frontImage?.dimensions || docItem.imageDimensions || '',
        imageFingerprint:
          frontImage?.fingerprint || docItem.imageFingerprint || '',
        status: 'Uploaded',
      });
      setEditingDocId(null);
    } finally {
      setDocBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Unified Relocation & Work Permit Application Form */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Unified Overseas Relocation &amp; Employment Form
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Fill out your applicant dossier once. One-Click Apply attaches this verified profile to every overseas submission.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
              profile?.relocationFormCompleted ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {profile?.relocationFormCompleted ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <FileWarning className="w-4 h-4 shrink-0" />
            )}
            <span>
              {profile?.relocationFormCompleted ? 'Dossier Complete' : 'Incomplete Form'}
            </span>
          </span>
        </div>

        {profileSavedMsg && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Relocation Application Form saved. Job eligibility scores updated across all sectors.</span>
          </div>
        )}

        <form onSubmit={handleProfileSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Legal Name (As on Passport)
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Country of Citizenship
              </label>
              <select
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              >
                {AFRICAN_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                WhatsApp / Mobile Phone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+254 7XX XXX XXX"
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Preferred Destination Region
              </label>
              <select
                value={targetRegion}
                onChange={(e) => setTargetRegion(e.target.value as TargetRegion)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              >
                <option value="Canada">Canada</option>
                <option value="Europe">Europe (Ireland, Luxembourg, Germany, UK)</option>
                <option value="Gulf">Gulf (UAE, Qatar)</option>
                <option value="All">All Regions</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Primary Work Sector
              </label>
              <select
                value={primarySector}
                onChange={(e) => setPrimarySector(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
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
                Years of Work Experience
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3 pt-4 border-t border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Do you have a valid International Passport?
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    If you do not have a passport yet, our team handles your eCitizen passport application for KSh 12,500.
                  </p>
                </div>
                <div className="inline-flex p-1 bg-slate-100 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setHasPassport(true)}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      hasPassport
                        ? 'bg-white text-slate-900 border border-slate-200'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    Yes, I have one
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasPassport(false)}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      !hasPassport
                        ? 'bg-white text-slate-900 border border-slate-200'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    No passport yet
                  </button>
                </div>
              </div>

              {!hasPassport && profile?.passportFeeStatus !== 'Paid' && (
                <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900">
                        Passport Processing Fee Required: <span className="font-mono tabular-nums">KSh 12,500</span>
                      </p>
                      <p className="text-slate-700 mt-0.5">
                        Pay now via M-Pesa or Card to open your passport processing application.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={payingPassportFee}
                    onClick={handlePayPassportFeeClick}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>
                      {payingPassportFee ? 'Confirming...' : 'Pay KSh 12,500 Passport Fee'}
                    </span>
                  </button>
                </div>
              )}

              {profile?.passportFeeStatus === 'Paid' && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Passport Processing Fee Paid (<span className="font-mono font-semibold tabular-nums">KSh 12,500</span>
                    {profile.passportFeeRef ? ` · Ref: ${profile.passportFeeRef}` : ''}).
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                International Passport Number
              </label>
              <input
                type="text"
                disabled={!hasPassport}
                value={hasPassport ? passportNumber : ''}
                onChange={(e) => setPassportNumber(e.target.value)}
                placeholder={hasPassport ? 'e.g., AK1234567' : 'Pending passport processing'}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Passport Expiry Date
              </label>
              <input
                type="date"
                disabled={!hasPassport}
                value={hasPassport ? passportExpiry : ''}
                onChange={(e) => setPassportExpiry(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                National ID Number
              </label>
              <input
                type="text"
                value={nationalIdNumber}
                onChange={(e) => setNationalIdNumber(e.target.value)}
                placeholder="e.g., NIN / Huduma / Ghana Card"
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Education / Trade Certification
              </label>
              <input
                type="text"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Spoken Languages
              </label>
              <input
                type="text"
                value={languages}
                onChange={(e) => setLanguages(e.target.value)}
                placeholder="e.g., English (Fluent), French (Basic)"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Emergency Contact Name &amp; Phone
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="Contact Name"
                  className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
                <input
                  type="text"
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  placeholder="Phone"
                  className="w-full px-2.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Trade Skills &amp; Prior Work Summary
            </label>
            <textarea
              rows={2}
              value={skillsSummary}
              onChange={(e) => setSkillsSummary(e.target.value)}
              placeholder="Summarize your hospitality, retail, caregiving, factory, farming, or construction trade experience..."
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingProfile ? 'Saving Dossier...' : 'Save Relocation Form & Verify Profile'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* 2. Secure Document Vault */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
            <span>Secure Document Submission Vault</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Submit your Passport, National ID, Birth Certificate, and supporting credentials once for instant eligibility &amp; embassy filings.
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {documents.map((docItem) => {
            const meta = CORE_VAULT_DOCUMENTS.find((c) => c.docType === docItem.docType);
            const isEditing = editingDocId === docItem.id;
            const isNationalId = docItem.docType === 'National ID';
            const frontThumb = getDocPreviewFromLocal(uid, docItem.id, 'front');
            const backThumb = isNationalId
              ? getDocPreviewFromLocal(uid, docItem.id, 'back')
              : null;

            const statusColor =
              docItem.status === 'Verified'
                ? 'text-emerald-700'
                : docItem.status === 'Uploaded' || docItem.status === 'Under Review'
                  ? 'text-slate-900'
                  : docItem.status === 'Action Required'
                    ? 'text-red-700'
                    : 'text-amber-700';

            return (
              <div key={docItem.id} className="px-6 py-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {docItem.title}
                      </p>
                      {meta?.requiredForAll && (
                        <span className="text-[11px] font-medium text-emerald-700">
                          · Mandatory Photo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {meta?.description}
                    </p>
                    {(docItem.fileName || docItem.referenceNumber) && (
                      <p className="font-mono text-[11px] text-slate-600 tabular-nums">
                        {docItem.fileName
                          ? `Front: ${docItem.fileName} (${docItem.fileSizeLabel})`
                          : ''}
                        {docItem.backFileName
                          ? ` · Back: ${docItem.backFileName} (${docItem.backFileSizeLabel})`
                          : ''}
                        {docItem.referenceNumber ? ` · Ref: ${docItem.referenceNumber}` : ''}
                        {docItem.imageDimensions ? ` · ${docItem.imageDimensions}` : ''}
                      </p>
                    )}
                    {docItem.imageFingerprint && (
                      <p className="font-mono text-[10px] text-slate-500">
                        Verified Image Hash: {docItem.imageFingerprint}
                      </p>
                    )}
                    {docItem.officerNote && (
                      <p className="text-xs text-amber-800">
                        Officer note: {docItem.officerNote}
                      </p>
                    )}
                    {(frontThumb || backThumb) && (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {frontThumb && (
                          <div className="space-y-1">
                            <img
                              src={frontThumb}
                              alt={`${docItem.title} front`}
                              referrerPolicy="no-referrer"
                              className="h-20 w-32 object-cover rounded-lg border border-slate-300"
                            />
                            {isNationalId && (
                              <span className="block text-[10px] font-medium text-slate-500">
                                Front Side
                              </span>
                            )}
                          </div>
                        )}
                        {backThumb && (
                          <div className="space-y-1">
                            <img
                              src={backThumb}
                              alt={`${docItem.title} back`}
                              referrerPolicy="no-referrer"
                              className="h-20 w-32 object-cover rounded-lg border border-slate-300"
                            />
                            <span className="block text-[10px] font-medium text-slate-500">
                              Back Side
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className={`text-xs font-semibold ${statusColor}`}>
                      {docItem.status}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        isEditing ? setEditingDocId(null) : openDocEditor(docItem)
                      }
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {docItem.status === 'Missing'
                          ? 'Upload Photo'
                          : 'Update Photo'}
                      </span>
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <form
                    onSubmit={(e) => handleDocSubmit(e, docItem)}
                    className="mt-4 pt-4 border-t border-slate-200 space-y-4"
                  >
                    {docError && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>{docError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          {isNationalId
                            ? 'National ID Front Photo (JPG/PNG)'
                            : 'Document Photo (JPG/PNG)'}
                        </label>
                        <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
                          <Camera className="w-3.5 h-3.5" />
                          <span>
                            {frontImage ? 'Replace Front Photo' : 'Select Front Photo'}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) =>
                              void handleImagePick(
                                e.target.files?.[0],
                                docItem.id,
                                'front',
                                setFrontImage,
                              )
                            }
                            className="sr-only"
                          />
                        </label>
                        {frontImage && (
                          <p className="text-[11px] font-mono text-emerald-700 mt-1 truncate">
                            {frontImage.fileName} · {frontImage.dimensions}
                          </p>
                        )}
                      </div>

                      {isNationalId && (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            National ID Back Photo (JPG/PNG)
                          </label>
                          <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
                            <Camera className="w-3.5 h-3.5" />
                            <span>
                              {backImage ? 'Replace Back Photo' : 'Select Back Photo'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={(e) =>
                                void handleImagePick(
                                  e.target.files?.[0],
                                  docItem.id,
                                  'back',
                                  setBackImage,
                                )
                              }
                              className="sr-only"
                            />
                          </label>
                          {backImage && (
                            <p className="text-[11px] font-mono text-emerald-700 mt-1 truncate">
                              {backImage.fileName} · {backImage.dimensions}
                            </p>
                          )}
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Document Reference / ID Number
                        </label>
                        <input
                          type="text"
                          required
                          minLength={4}
                          value={docRefInput}
                          onChange={(e) => setDocRefInput(e.target.value)}
                          placeholder="Document number"
                          className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Issue Date
                        </label>
                        <input
                          type="date"
                          value={docIssueInput}
                          onChange={(e) => setDocIssueInput(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Expiry Date (if applicable)
                        </label>
                        <input
                          type="date"
                          value={docExpiryInput}
                          onChange={(e) => setDocExpiryInput(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingDocId(null)}
                        className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={docBusy}
                        className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        {docBusy ? 'Verifying & Saving...' : 'Submit Document Photos'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
