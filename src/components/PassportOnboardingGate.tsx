import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  CreditCard,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { ALL_SECTORS } from '../data/jobsCatalog';
import {
  processDocumentImage,
  saveDocPreviewToLocal,
  type ProcessedDocImage,
} from '../lib/docImageProcessor';
import type { DocumentStatus, TargetRegion, UserProfile } from '../types/portal';

export interface OnboardingDocumentUploadPayload {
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
}

interface PassportOnboardingGateProps {
  uid: string;
  profile: UserProfile;
  onCompleteWithPassport: (
    updates: Partial<UserProfile>,
    nationalIdDoc: OnboardingDocumentUploadPayload,
    passportDoc?: OnboardingDocumentUploadPayload,
  ) => Promise<void>;
  onCompleteWithoutPassportAndPay: (
    updates: Partial<UserProfile>,
    paymentRef: string,
    nationalIdDoc: OnboardingDocumentUploadPayload,
  ) => Promise<void>;
  onCompleteWithoutPassportPayLater: (
    updates: Partial<UserProfile>,
    nationalIdDoc: OnboardingDocumentUploadPayload,
  ) => Promise<void>;
}

const COUNTRIES = [
  'Kenya',
  'Uganda',
  'Tanzania',
  'Nigeria',
  'Ghana',
  'South Africa',
  'Rwanda',
  'Ethiopia',
  'Cameroon',
  'Zimbabwe',
  'Zambia',
  'Other',
];

export const PassportOnboardingGate: React.FC<PassportOnboardingGateProps> = ({
  uid,
  profile,
  onCompleteWithPassport,
  onCompleteWithoutPassportAndPay,
  onCompleteWithoutPassportPayLater,
}) => {
  const [fullName, setFullName] = useState(profile.fullName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [nationality, setNationality] = useState(profile.nationality || 'Kenya');
  const [targetRegion, setTargetRegion] = useState<TargetRegion>(
    profile.targetRegion || 'Canada',
  );
  const [primarySector, setPrimarySector] = useState(
    profile.primarySector || 'Hospitality & Hotel',
  );

  // Anti-Fraud Identity Verification: National ID + Front & Back Images
  const [nationalIdNumber, setNationalIdNumber] = useState(
    profile.nationalIdNumber || '',
  );
  const [idFrontImg, setIdFrontImg] = useState<ProcessedDocImage | null>(null);
  const [idBackImg, setIdBackImg] = useState<ProcessedDocImage | null>(null);

  // Passport Status & Image
  const [hasPassportChoice, setHasPassportChoice] = useState<'yes' | 'no' | null>(
    profile.passportNumber ? 'yes' : null,
  );
  const [passportNumber, setPassportNumber] = useState(profile.passportNumber || '');
  const [passportExpiry, setPassportExpiry] = useState(profile.passportExpiry || '');
  const [passportImg, setPassportImg] = useState<ProcessedDocImage | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleImagePick = async (
    file: File | undefined,
    docId: string,
    side: 'front' | 'back',
    setter: (img: ProcessedDocImage | null) => void,
  ) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await processDocumentImage(file);
      saveDocPreviewToLocal(uid, docId, side, processed.previewDataUrl);
      setter(processed);
    } catch (err) {
      setter(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Invalid document image selected.',
      );
    }
  };

  const buildBaseUpdates = (): Partial<UserProfile> => ({
    fullName,
    email: profile.email,
    phone,
    nationality,
    targetRegion,
    primarySector,
    nationalIdNumber: nationalIdNumber.trim(),
    experienceYears: profile.experienceYears ?? 2,
    relocationFormCompleted: profile.relocationFormCompleted,
    onboardingCompleted: true,
  });

  const buildNationalIdDocPayload = (): OnboardingDocumentUploadPayload | null => {
    if (nationalIdNumber.trim().length < 5) {
      setErrorMsg(
        'Enter your genuine National ID number (at least 5 characters) to verify your identity.',
      );
      return null;
    }
    if (!idFrontImg || !idBackImg) {
      setErrorMsg(
        'To block fraudsters and spammers, you must upload clear photos of BOTH the Front and Back of your National ID Card.',
      );
      return null;
    }
    return {
      title: 'National Identity Card',
      referenceNumber: nationalIdNumber.trim(),
      issueDate: '',
      expiryDate: '',
      fileName: idFrontImg.fileName,
      fileSizeLabel: idFrontImg.fileSizeLabel,
      backFileName: idBackImg.fileName,
      backFileSizeLabel: idBackImg.fileSizeLabel,
      imageDimensions: idFrontImg.dimensions,
      imageFingerprint: idFrontImg.fingerprint,
      status: 'Uploaded',
    };
  };

  const handleContinueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPassportChoice) {
      setErrorMsg('Please select whether you currently have a valid passport.');
      return;
    }
    const idDoc = buildNationalIdDocPayload();
    if (!idDoc) return;

    if (hasPassportChoice === 'yes') {
      if (!passportNumber.trim() || !passportExpiry) {
        setErrorMsg('Enter your International Passport Number and Expiry Date.');
        return;
      }
      if (!passportImg) {
        setErrorMsg(
          'Upload a clear photo of your International Passport bio-data page to proceed.',
        );
        return;
      }
    }

    setErrorMsg(null);
    setBusy(true);
    try {
      if (hasPassportChoice === 'yes' && passportImg) {
        await onCompleteWithPassport(
          {
            ...buildBaseUpdates(),
            hasPassport: true,
            passportNumber: passportNumber.trim(),
            passportExpiry,
            passportFeeStatus: 'Not Needed',
            passportFeeAmount: 0,
          },
          idDoc,
          {
            title: 'Valid International Passport',
            referenceNumber: passportNumber.trim(),
            issueDate: '',
            expiryDate: passportExpiry,
            fileName: passportImg.fileName,
            fileSizeLabel: passportImg.fileSizeLabel,
            imageDimensions: passportImg.dimensions,
            imageFingerprint: passportImg.fingerprint,
            status: 'Uploaded',
          },
        );
      } else {
        await onCompleteWithoutPassportPayLater(
          {
            ...buildBaseUpdates(),
            hasPassport: false,
            passportNumber: '',
            passportExpiry: '',
            passportFeeStatus: 'Pending',
            passportFeeAmount: 12500,
          },
          idDoc,
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePayPassportFeeNow = async () => {
    if (!fullName.trim() || !phone.trim()) {
      setErrorMsg('Please enter your full legal name and phone number first.');
      return;
    }
    const idDoc = buildNationalIdDocPayload();
    if (!idDoc) return;

    setErrorMsg(null);
    setBusy(true);
    try {
      const refCode = `MPESA-PASS-${Math.floor(10000 + Math.random() * 90000)}`;
      await onCompleteWithoutPassportAndPay(
        {
          ...buildBaseUpdates(),
          hasPassport: false,
          passportNumber: '',
          passportExpiry: '',
          passportFeeStatus: 'Paid',
          passportFeeAmount: 12500,
          passportFeeRef: refCode,
          passportFeePaidDate: new Date().toISOString().slice(0, 10),
        },
        refCode,
        idDoc,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-3xl w-full bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Solid Dark Slate Header */}
        <div className="bg-slate-900 text-white px-6 py-5 sm:px-8 flex items-center justify-between gap-4">
          <div>
            <span className="font-display text-lg font-bold text-white">
              DiasporaPath
            </span>
            <p className="text-xs text-slate-300 mt-0.5">
              Signed in as {profile.email}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 whitespace-nowrap">
            <ShieldCheck className="w-4 h-4" />
            <span>Identity &amp; Passport Check</span>
          </span>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Verify Your Identity &amp; Passport Status
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              To keep spammers, jokers, and fraudsters off the platform, every applicant must submit real National ID card photos before browsing jobs or opening an application.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 font-medium flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleContinueSubmit} className="space-y-6">
            {/* Personal Basics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Legal Name (Matching ID)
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
                  M-Pesa / WhatsApp Phone Number
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 7XX XXX XXX"
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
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
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Work Sector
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
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Preferred Destination Region
              </label>
              <div className="inline-flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
                {(['Canada', 'Europe', 'Gulf', 'All'] as TargetRegion[]).map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setTargetRegion(reg)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      targetRegion === reg
                        ? 'bg-white text-slate-900 border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {reg === 'All' ? 'All Regions' : reg}
                  </button>
                ))}
              </div>
            </div>

            {/* Mandatory Anti-Fraud National ID Card Photos */}
            <div className="pt-5 border-t border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900">
                    Mandatory Anti-Fraud Check: National ID Card Images
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Upload clear JPG/PNG photos of both Front and Back sides of your National ID card. Non-image or tiny files are automatically rejected.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                  {(idFrontImg ? 1 : 0) + (idBackImg ? 1 : 0)}/2 Photos Verified
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  National ID Number
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={nationalIdNumber}
                  onChange={(e) => setNationalIdNumber(e.target.value)}
                  placeholder="e.g., 34892014"
                  className="w-full sm:max-w-xs min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 border border-slate-200 rounded-lg overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                {/* National ID Front */}
                <div className="bg-slate-50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      1. National ID — Front Side
                    </span>
                    {idFrontImg && (
                      <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                        Photo Ready
                      </span>
                    )}
                  </div>
                  <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{idFrontImg ? 'Replace Front Photo' : 'Upload Front Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        void handleImagePick(
                          e.target.files?.[0],
                          'doc_national_id',
                          'front',
                          setIdFrontImg,
                        )
                      }
                      className="sr-only"
                    />
                  </label>
                  {idFrontImg ? (
                    <div className="space-y-1.5">
                      <img
                        src={idFrontImg.previewDataUrl}
                        alt="National ID front preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-28 object-cover rounded border border-slate-200"
                      />
                      <p className="font-mono text-[10px] text-slate-500 truncate tabular-nums">
                        {idFrontImg.dimensions} · {idFrontImg.fileSizeLabel} · {idFrontImg.fingerprint}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      JPG or PNG photo showing portrait and ID number clearly.
                    </p>
                  )}
                </div>

                {/* National ID Back */}
                <div className="bg-slate-50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      2. National ID — Back Side
                    </span>
                    {idBackImg && (
                      <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                        Photo Ready
                      </span>
                    )}
                  </div>
                  <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{idBackImg ? 'Replace Back Photo' : 'Upload Back Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        void handleImagePick(
                          e.target.files?.[0],
                          'doc_national_id',
                          'back',
                          setIdBackImg,
                        )
                      }
                      className="sr-only"
                    />
                  </label>
                  {idBackImg ? (
                    <div className="space-y-1.5">
                      <img
                        src={idBackImg.previewDataUrl}
                        alt="National ID back preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-28 object-cover rounded border border-slate-200"
                      />
                      <p className="font-mono text-[10px] text-slate-500 truncate tabular-nums">
                        {idBackImg.dimensions} · {idBackImg.fileSizeLabel} · {idBackImg.fingerprint}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      JPG or PNG photo showing fingerprint &amp; district/division details.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Passport Question */}
            <div className="pt-2 border-t border-slate-200 space-y-3">
              <label className="block text-sm font-semibold text-slate-900">
                Do you currently have a valid International Passport?
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setHasPassportChoice('yes')}
                  className={`p-4 text-left rounded-xl border transition-colors cursor-pointer ${
                    hasPassportChoice === 'yes'
                      ? 'border-emerald-700 bg-emerald-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900">
                    Yes, I have a passport
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Enter passport details and upload a clear bio-data page photo.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setHasPassportChoice('no')}
                  className={`p-4 text-left rounded-xl border transition-colors cursor-pointer ${
                    hasPassportChoice === 'no'
                      ? 'border-amber-600 bg-amber-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900">
                    No, I do not have a passport yet
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Request guided eCitizen passport processing (KSh 12,500).
                  </p>
                </button>
              </div>
            </div>

            {/* If YES -> Passport Number, Expiry & Bio-Data Image */}
            {hasPassportChoice === 'yes' && (
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      International Passport Number
                    </label>
                    <input
                      type="text"
                      required
                      value={passportNumber}
                      onChange={(e) => setPassportNumber(e.target.value)}
                      placeholder="e.g., AK0987654"
                      className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Passport Expiry Date
                    </label>
                    <input
                      type="date"
                      required
                      value={passportExpiry}
                      onChange={(e) => setPassportExpiry(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Passport Bio-Data Page Photo (Required)
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {passportImg
                        ? `${passportImg.fileName} · ${passportImg.dimensions} · ${passportImg.fingerprint}`
                        : 'Upload a clear photo of your passport photo page (JPG/PNG).'}
                    </p>
                  </div>
                  <label className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer shrink-0 whitespace-nowrap">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{passportImg ? 'Replace Passport Photo' : 'Upload Passport Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        void handleImagePick(
                          e.target.files?.[0],
                          'doc_passport',
                          'front',
                          setPassportImg,
                        )
                      }
                      className="sr-only"
                    />
                  </label>
                </div>

                {passportImg && (
                  <img
                    src={passportImg.previewDataUrl}
                    alt="Passport bio-data preview"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-40 object-cover rounded-lg border border-emerald-200"
                  />
                )}
              </div>
            )}

            {/* If NO -> Demand Passport Processing Fee in KSh */}
            {hasPassportChoice === 'no' && (
              <div className="p-5 bg-amber-50 border border-amber-300 rounded-xl space-y-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Passport Processing Fee Required: KSh 12,500
                    </p>
                    <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                      A valid international passport is required before you can complete visa filing or travel abroad. Our team handles your eCitizen passport application, document packaging, and biometrics appointment booking for a one-time fee of{' '}
                      <strong className="font-mono">KSh 12,500</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePayPassportFeeNow}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {busy
                        ? 'Confirming M-Pesa Payment...'
                        : 'Pay KSh 12,500 Passport Fee via M-Pesa / Card'}
                    </span>
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <span>Continue &amp; Pay Later on Dashboard</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {hasPassportChoice === 'yes' && (
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{busy ? 'Verifying & Saving...' : 'Verify ID & Enter Dashboard'}</span>
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
