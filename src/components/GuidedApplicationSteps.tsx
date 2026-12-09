import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FileText,
  Lock,
  Plane,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  getDocPreviewFromLocal,
  processDocumentImage,
  saveDocPreviewToLocal,
  type ProcessedDocImage,
} from '../lib/docImageProcessor';
import { formatKes } from '../lib/validation';
import type {
  DocumentStatus,
  FeeItem,
  FlightBooking,
  FlightStatus,
  JobApplication,
  UserProfile,
  VaultDocument,
} from '../types/portal';

interface GuidedApplicationStepsProps {
  uid: string;
  app: JobApplication;
  profile: UserProfile | null;
  documents: VaultDocument[];
  fees: FeeItem[];
  flight: FlightBooking | null;
  onPayStepFee: (fee: FeeItem, paymentRef: string) => Promise<void>;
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
  onCompleteStep: (stepNumber: number, note: string) => Promise<void>;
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
}

export const GuidedApplicationSteps: React.FC<GuidedApplicationStepsProps> = ({
  uid,
  app,
  profile,
  documents,
  fees,
  flight,
  onPayStepFee,
  onPayPassportFee,
  onSaveProfileAndCompleteStep1,
  onUploadDoc,
  onCompleteStep,
  onSaveFlightAndCompleteStep5,
}) => {
  const appFees = fees.filter((f) => f.applicationId === app.id);

  const firstPendingStep =
    app.visaSteps.find((s) => s.status !== 'Completed')?.stepNumber || 5;
  const [expandedStep, setExpandedStep] = useState<number>(firstPendingStep);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Step 1: Guided Application Form state
  const nationalIdDoc = documents.find((d) => d.docType === 'National ID');
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [nationality, setNationality] = useState(profile?.nationality || 'Kenya');
  const [nationalIdNumber, setNationalIdNumber] = useState(
    profile?.nationalIdNumber || nationalIdDoc?.referenceNumber || '',
  );
  const [step1IdFront, setStep1IdFront] = useState<ProcessedDocImage | null>(null);
  const [step1IdBack, setStep1IdBack] = useState<ProcessedDocImage | null>(null);
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [passportNumber, setPassportNumber] = useState(profile?.passportNumber || '');
  const [passportExpiry, setPassportExpiry] = useState(profile?.passportExpiry || '');
  const [experienceYears, setExperienceYears] = useState(profile?.experienceYears ?? 2);
  const [emergencyContactName, setEmergencyContactName] = useState(
    profile?.emergencyContactName || '',
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    profile?.emergencyContactPhone || '',
  );

  // Step 2: Inline document image submission state
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [docRef, setDocRef] = useState('');
  const [frontImg, setFrontImg] = useState<ProcessedDocImage | null>(null);
  const [backImg, setBackImg] = useState<ProcessedDocImage | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  // Step 5: Simple Flight Form state
  const [airline, setAirline] = useState(flight?.airline || '');
  const [flightNumber, setFlightNumber] = useState(flight?.flightNumber || '');
  const [originAirport, setOriginAirport] = useState(flight?.originAirport || '');
  const [destinationAirport, setDestinationAirport] = useState(
    flight?.destinationAirport || `${app.city} Intl Airport`,
  );
  const [departureDate, setDepartureDate] = useState(flight?.departureDate || '');
  const [arrivalDate, setArrivalDate] = useState(flight?.arrivalDate || '');
  const [bookingRef, setBookingRef] = useState(flight?.bookingRef || '');

  useEffect(() => {
    setExpandedStep(firstPendingStep);
  }, [app.id, firstPendingStep]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || '');
      setNationality(profile.nationality || 'Kenya');
      setNationalIdNumber(
        profile.nationalIdNumber || nationalIdDoc?.referenceNumber || '',
      );
      setPassportNumber(profile.passportNumber || '');
      setPassportExpiry(profile.passportExpiry || '');
      setExperienceYears(profile.experienceYears ?? 2);
      setEmergencyContactName(profile.emergencyContactName || '');
      setEmergencyContactPhone(profile.emergencyContactPhone || '');
    }
  }, [profile, nationalIdDoc?.referenceNumber]);

  useEffect(() => {
    if (flight) {
      setAirline(
        flight.airline === 'Pending Step 5 Flight Booking' ? '' : flight.airline,
      );
      setFlightNumber(flight.flightNumber === 'TBD' ? '' : flight.flightNumber);
      setOriginAirport(
        flight.originAirport === 'Home International Airport' ? '' : flight.originAirport,
      );
      setDestinationAirport(flight.destinationAirport || `${app.city} Intl Airport`);
      setDepartureDate(
        flight.departureDate === 'Pending Step 4 Visa' ? '' : flight.departureDate,
      );
      setArrivalDate(
        flight.arrivalDate === 'Pending Step 4 Visa' ? '' : flight.arrivalDate,
      );
      setBookingRef(flight.bookingRef === 'PENDING' ? '' : flight.bookingRef);
    }
  }, [flight, app.city]);

  const handlePayFee = async (fee: FeeItem) => {
    setBusyAction(`pay_${fee.stepNumber}`);
    try {
      const refCode = `DP-${fee.stepNumber}-${Math.floor(10000 + Math.random() * 90000)}`;
      await onPayStepFee(fee, refCode);
      setExpandedStep(fee.stepNumber);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePickStep1IdImage = async (
    file: File | undefined,
    side: 'front' | 'back',
    setter: (img: ProcessedDocImage | null) => void,
  ) => {
    if (!file) return;
    setStep1Error(null);
    try {
      const processed = await processDocumentImage(file);
      saveDocPreviewToLocal(uid, 'doc_national_id', side, processed.previewDataUrl);
      setter(processed);
    } catch (err) {
      setter(null);
      setStep1Error(err instanceof Error ? err.message : 'Invalid National ID photo.');
    }
  };

  const handleStep1FormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep1Error(null);

    const trimmedId = nationalIdNumber.trim();
    if (trimmedId.length < 5) {
      setStep1Error('Enter your genuine National ID number (at least 5 characters).');
      return;
    }

    const existingIdFront =
      Boolean(nationalIdDoc?.fileName) &&
      Boolean(getDocPreviewFromLocal(uid, 'doc_national_id', 'front'));
    const existingIdBack =
      Boolean(nationalIdDoc?.backFileName) &&
      Boolean(getDocPreviewFromLocal(uid, 'doc_national_id', 'back'));

    const hasFront = Boolean(step1IdFront) || existingIdFront;
    const hasBack = Boolean(step1IdBack) || existingIdBack;

    if (!hasFront || !hasBack) {
      setStep1Error(
        'Anti-fraud verification requires clear JPG/PNG photos of BOTH the Front and Back of your National ID Card.',
      );
      return;
    }

    setBusyAction('step1');
    try {
      if (step1IdFront || step1IdBack || nationalIdDoc?.status === 'Missing') {
        await onUploadDoc('doc_national_id', {
          title: nationalIdDoc?.title || 'National Identity Card',
          referenceNumber: trimmedId,
          issueDate: nationalIdDoc?.issueDate || '',
          expiryDate: nationalIdDoc?.expiryDate || '',
          fileName: step1IdFront?.fileName || nationalIdDoc?.fileName || '',
          fileSizeLabel:
            step1IdFront?.fileSizeLabel || nationalIdDoc?.fileSizeLabel || '',
          backFileName: step1IdBack?.fileName || nationalIdDoc?.backFileName || '',
          backFileSizeLabel:
            step1IdBack?.fileSizeLabel || nationalIdDoc?.backFileSizeLabel || '',
          imageDimensions:
            step1IdFront?.dimensions || nationalIdDoc?.imageDimensions || '',
          imageFingerprint:
            step1IdFront?.fingerprint || nationalIdDoc?.imageFingerprint || '',
          status:
            nationalIdDoc?.status === 'Verified' ? 'Verified' : 'Uploaded',
        });
      }

      await onSaveProfileAndCompleteStep1({
        fullName,
        email: profile?.email || '',
        phone,
        nationality,
        targetRegion: profile?.targetRegion || 'Canada',
        primarySector: profile?.primarySector || app.sector,
        experienceYears: Number(experienceYears),
        passportNumber: profile?.hasPassport === false ? '' : passportNumber,
        passportExpiry: profile?.hasPassport === false ? '' : passportExpiry,
        nationalIdNumber: trimmedId,
        educationLevel: profile?.educationLevel || 'Secondary / Vocational Diploma',
        languages: profile?.languages || 'English (Fluent)',
        skillsSummary: profile?.skillsSummary || '',
        emergencyContactName,
        emergencyContactPhone,
        relocationFormCompleted: true,
      });
      await onCompleteStep(
        1,
        `Application Form & National ID photos submitted for ${app.jobTitle}. Ready for Step 2.`,
      );
      setExpandedStep(2);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePickStep2Image = async (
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
      setDocError(err instanceof Error ? err.message : 'Invalid document photo.');
    }
  };

  const handleQuickDocUpload = async (e: React.FormEvent, docItem: VaultDocument) => {
    e.preventDefault();
    setDocError(null);

    const existingFrontPreview = getDocPreviewFromLocal(uid, docItem.id, 'front');
    const existingBackPreview = getDocPreviewFromLocal(uid, docItem.id, 'back');
    const needsBackSide = docItem.docType === 'National ID';

    if (!frontImg && !(docItem.fileName && existingFrontPreview)) {
      setDocError(
        `Upload a clear JPG or PNG photo of your ${docItem.title} before saving.`,
      );
      return;
    }

    if (
      needsBackSide &&
      !backImg &&
      !(docItem.backFileName && existingBackPreview)
    ) {
      setDocError(
        'Upload BOTH Front and Back photos of your National ID Card to prevent fraud.',
      );
      return;
    }

    setBusyAction(`doc_${docItem.id}`);
    try {
      await onUploadDoc(docItem.id, {
        title: docItem.title,
        referenceNumber: docRef.trim(),
        issueDate: docItem.issueDate || '',
        expiryDate: docItem.expiryDate || '',
        fileName: frontImg?.fileName || docItem.fileName || '',
        fileSizeLabel: frontImg?.fileSizeLabel || docItem.fileSizeLabel || '',
        backFileName: needsBackSide
          ? backImg?.fileName || docItem.backFileName || ''
          : docItem.backFileName || '',
        backFileSizeLabel: needsBackSide
          ? backImg?.fileSizeLabel || docItem.backFileSizeLabel || ''
          : docItem.backFileSizeLabel || '',
        imageDimensions: frontImg?.dimensions || docItem.imageDimensions || '',
        imageFingerprint: frontImg?.fingerprint || docItem.imageFingerprint || '',
        status: 'Uploaded',
      });
      setActiveDocId(null);
      setDocRef('');
      setFrontImg(null);
      setBackImg(null);
    } finally {
      setBusyAction(null);
    }
  };

  const handleStep5Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flight) return;
    setBusyAction('step5');
    try {
      await onSaveFlightAndCompleteStep5(flight.id, {
        airline: airline || 'Air Canada',
        flightNumber: flightNumber || 'AC873',
        originAirport: originAirport || 'NBO (Nairobi)',
        destinationAirport: destinationAirport || `${app.city} Intl Airport`,
        departureDate: departureDate || '2026-12-28 22:30',
        arrivalDate: arrivalDate || '2026-12-29 06:45',
        bookingRef: bookingRef || 'PNR8842K',
        status: 'Ticket Issued',
        baggageAllowance: '2 x 23kg Checked',
        transitCity: 'Direct / 1-Stop',
        terminalNotes: 'Arrival reception & city registration scheduled.',
      });
      await onCompleteStep(
        5,
        `Flight ${flightNumber || 'booked'} (${bookingRef || 'PNR confirmed'}) & arrival settlement completed.`,
      );
    } finally {
      setBusyAction(null);
    }
  };

  const coreDocs = documents.filter((d) =>
    ['International Passport', 'National ID', 'Birth Certificate'].includes(d.docType),
  );
  const coreDocsUploadedCount = coreDocs.filter((d) => d.status !== 'Missing').length;
  const needsPassportFee =
    profile?.hasPassport === false && profile?.passportFeeStatus !== 'Paid';

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Ledger Header */}
      <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-slate-900">
          5-Step Relocation Milestone Ledger
        </h3>
        <span className="font-mono text-[11px] font-medium text-slate-600 tabular-nums">
          All fees in Kenyan Shillings (KSh)
        </span>
      </div>

      {/* Unified Hairline-Divided Step Rows */}
      <div className="divide-y divide-slate-200">
        {app.visaSteps.map((step) => {
          const fee = appFees.find((f) => f.stepNumber === step.stepNumber);
          const isPaid = !fee || fee.status === 'Paid' || fee.status === 'Waived';
          const isCompleted = step.status === 'Completed';
          const isExpanded = expandedStep === step.stepNumber;
          const prevStep = app.visaSteps.find((s) => s.stepNumber === step.stepNumber - 1);
          const prevCompleted = step.stepNumber === 1 || prevStep?.status === 'Completed';

          return (
            <div key={step.stepNumber} className="bg-white">
              {/* Step Row Trigger */}
              <button
                type="button"
                onClick={() => setExpandedStep(isExpanded ? 0 : step.stepNumber)}
                className={`w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer ${
                  isExpanded
                    ? 'bg-emerald-50/60'
                    : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5 ${
                      isCompleted
                        ? 'bg-emerald-700 text-white'
                        : isPaid
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isCompleted ? '✓' : `0${step.stepNumber}`}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-slate-900 leading-snug">
                      Step {step.stepNumber}: {step.title}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                      {step.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 pl-11 sm:pl-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                  {fee && (
                    <div className="flex sm:flex-col items-baseline sm:items-end gap-2 sm:gap-0 sm:text-right">
                      <span className="font-mono text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatKes(fee.amount, fee.currency)}
                      </span>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap ${
                          isPaid ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isPaid ? 'Paid' : 'Due'}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        isCompleted
                          ? 'text-emerald-700'
                          : isPaid
                            ? 'text-slate-900'
                            : 'text-slate-400'
                      }`}
                    >
                      {isCompleted
                        ? 'Completed'
                        : isPaid
                          ? 'In Progress'
                          : 'Locked'}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </div>
                </div>
              </button>

              {/* Expanded Workspace Panel */}
              {isExpanded && (
                <div className="px-5 pb-6 pt-4 border-t border-slate-200 bg-white space-y-5">
                  {!prevCompleted && (
                    <div className="py-2.5 px-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                      Complete Step {step.stepNumber - 1} first to proceed in order.
                    </div>
                  )}

                  {/* Pay-to-Unlock Strip */}
                  {fee && !isPaid && (
                    <div className="p-4 bg-slate-900 text-white rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-white flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>{fee.feeLabel}</span>
                        </p>
                        <p className="text-xs text-slate-300">{fee.notes}</p>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction === `pay_${fee.stepNumber}` || !prevCompleted}
                        onClick={() => handlePayFee(fee)}
                        className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>
                          {busyAction === `pay_${fee.stepNumber}`
                            ? 'Confirming Payment...'
                            : `Pay ${formatKes(fee.amount, fee.currency)} via M-Pesa / Card`}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Step 1 Form + National ID Verification */}
                  {isPaid && step.stepNumber === 1 && (
                    <form onSubmit={handleStep1FormSubmit} className="space-y-5">
                      <div className="bg-[#064E3B] text-white rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4">
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <FileText className="w-4 h-4 text-emerald-300 shrink-0" />
                          <span>Application Dossier Open — {app.jobTitle}</span>
                        </div>
                        {fee?.paymentReference && (
                          <span className="font-mono text-[11px] font-semibold text-emerald-200 tabular-nums whitespace-nowrap pl-6 sm:pl-0">
                            Receipt: {fee.paymentReference}
                          </span>
                        )}
                      </div>

                      {step1Error && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 font-medium flex items-start gap-2">
                          <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                          <span>{step1Error}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Full Legal Name
                          </label>
                          <input
                            type="text"
                            required
                            minLength={2}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            WhatsApp / Phone
                          </label>
                          <input
                            type="text"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+254 7XX XXX XXX"
                            className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Nationality
                          </label>
                          <input
                            type="text"
                            required
                            value={nationality}
                            onChange={(e) => setNationality(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Years Experience
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={60}
                            value={experienceYears}
                            onChange={(e) => setExperienceYears(Number(e.target.value))}
                            className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                          />
                        </div>

                        {profile?.hasPassport === false ? (
                          <div className="sm:col-span-2 py-2.5 px-3.5 bg-amber-50 border border-amber-300 rounded-lg flex flex-col justify-center">
                            <p className="text-[11px] font-bold text-amber-900">
                              Passport Status: eCitizen Processing (KSh 12,500)
                            </p>
                            <p className="text-xs text-slate-700 mt-0.5">
                              {profile.passportFeeStatus === 'Paid'
                                ? `Fee Paid (${profile.passportFeeRef || 'Confirmed'}) — number updates once issued.`
                                : 'Pending passport processing fee — pay in Profile or Step 2.'}
                            </p>
                          </div>
                        ) : (
                          <>
                            <div>
                              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                                Passport Number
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
                                Passport Expiry
                              </label>
                              <input
                                type="date"
                                required
                                value={passportExpiry}
                                onChange={(e) => setPassportExpiry(e.target.value)}
                                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                              />
                            </div>
                          </>
                        )}

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Emergency Contact Name
                          </label>
                          <input
                            type="text"
                            required
                            value={emergencyContactName}
                            onChange={(e) => setEmergencyContactName(e.target.value)}
                            placeholder="Next of kin name"
                            className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Emergency Phone
                          </label>
                          <input
                            type="text"
                            required
                            value={emergencyContactPhone}
                            onChange={(e) => setEmergencyContactPhone(e.target.value)}
                            placeholder="+254 7XX XXX XXX"
                            className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                          />
                        </div>
                      </div>

                      {/* Hairline-Divided National ID Anti-Fraud Section */}
                      {(() => {
                        const savedFrontThumb = getDocPreviewFromLocal(
                          uid,
                          'doc_national_id',
                          'front',
                        );
                        const savedBackThumb = getDocPreviewFromLocal(
                          uid,
                          'doc_national_id',
                          'back',
                        );
                        const activeFrontPreview =
                          step1IdFront?.previewDataUrl || savedFrontThumb;
                        const activeBackPreview =
                          step1IdBack?.previewDataUrl || savedBackThumb;

                        return (
                          <div className="pt-5 border-t border-slate-200 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-slate-900">
                                  Mandatory Anti-Fraud Check: National ID Card Photos
                                </p>
                                <p className="text-xs text-slate-600 mt-0.5">
                                  Enter your National ID number and attach clear Front &amp; Back photos to block fake accounts.
                                </p>
                              </div>
                              <span className="font-mono text-xs font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                                {(activeFrontPreview ? 1 : 0) + (activeBackPreview ? 1 : 0)}/2 Ready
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
                              <div className="bg-slate-50 p-4 space-y-3">
                                <p className="text-xs font-semibold text-slate-900">
                                  1. National ID — Front Side
                                </p>
                                <label className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>
                                    {activeFrontPreview
                                      ? 'Replace Front Photo'
                                      : 'Upload Front Photo'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) =>
                                      void handlePickStep1IdImage(
                                        e.target.files?.[0],
                                        'front',
                                        setStep1IdFront,
                                      )
                                    }
                                    className="sr-only"
                                  />
                                </label>
                                {activeFrontPreview && (
                                  <img
                                    src={activeFrontPreview}
                                    alt="National ID front preview"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-24 object-cover rounded border border-slate-200"
                                  />
                                )}
                              </div>

                              <div className="bg-slate-50 p-4 space-y-3">
                                <p className="text-xs font-semibold text-slate-900">
                                  2. National ID — Back Side
                                </p>
                                <label className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>
                                    {activeBackPreview
                                      ? 'Replace Back Photo'
                                      : 'Upload Back Photo'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) =>
                                      void handlePickStep1IdImage(
                                        e.target.files?.[0],
                                        'back',
                                        setStep1IdBack,
                                      )
                                    }
                                    className="sr-only"
                                  />
                                </label>
                                {activeBackPreview && (
                                  <img
                                    src={activeBackPreview}
                                    alt="National ID back preview"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-24 object-cover rounded border border-slate-200"
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="flex justify-end pt-1">
                        <button
                          type="submit"
                          disabled={busyAction === 'step1' || isCompleted}
                          className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors duration-150 cursor-pointer"
                        >
                          {isCompleted
                            ? 'Application Form Submitted'
                            : busyAction === 'step1'
                              ? 'Verifying & Saving...'
                              : 'Submit Application Form & Continue to Step 2'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Step 2: Document Submission & Verification */}
                  {isPaid && step.stepNumber === 2 && (
                    <div className="space-y-4">
                      {needsPassportFee && (
                        <div className="p-4 bg-amber-50 border border-amber-300 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                            <div className="text-xs">
                              <p className="font-bold text-slate-900">
                                Passport Processing Fee Due:{' '}
                                <span className="font-mono tabular-nums">KSh 12,500</span>
                              </p>
                              <p className="text-slate-700 mt-0.5">
                                Pay the KSh 12,500 passport processing fee so our desk files your passport while verifying your ID &amp; Birth Certificate.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busyAction === 'pay_passport'}
                            onClick={async () => {
                              setBusyAction('pay_passport');
                              try {
                                await onPayPassportFee();
                              } finally {
                                setBusyAction(null);
                              }
                            }}
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>
                              {busyAction === 'pay_passport'
                                ? 'Confirming...'
                                : 'Pay KSh 12,500'}
                            </span>
                          </button>
                        </div>
                      )}

                      <p className="text-xs text-slate-600">
                        Upload clear JPG/PNG document photos below ({coreDocsUploadedCount}/3 submitted). National ID requires both Front and Back images.
                      </p>

                      <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                        {coreDocs.map((docItem) => {
                          const isNationalId = docItem.docType === 'National ID';
                          const frontThumb = getDocPreviewFromLocal(
                            uid,
                            docItem.id,
                            'front',
                          );
                          const backThumb = isNationalId
                            ? getDocPreviewFromLocal(uid, docItem.id, 'back')
                            : null;

                          return (
                            <div key={docItem.id} className="p-4">
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div className="space-y-1">
                                  <p className="text-xs font-semibold text-slate-900">
                                    {docItem.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    Status:{' '}
                                    <span className="font-medium text-slate-800">
                                      {docItem.status}
                                    </span>
                                    {docItem.fileName ? ` · Front: ${docItem.fileName}` : ''}
                                    {docItem.backFileName
                                      ? ` · Back: ${docItem.backFileName}`
                                      : ''}
                                    {docItem.imageDimensions
                                      ? ` · ${docItem.imageDimensions}`
                                      : ''}
                                  </p>
                                  {docItem.imageFingerprint && (
                                    <p className="font-mono text-[10px] text-slate-500">
                                      Audit Hash: {docItem.imageFingerprint}
                                    </p>
                                  )}
                                  {docItem.officerNote && (
                                    <p className="text-[11px] text-emerald-700">
                                      {docItem.officerNote}
                                    </p>
                                  )}
                                  {(frontThumb || backThumb) && (
                                    <div className="flex items-center gap-2 pt-1.5">
                                      {frontThumb && (
                                        <img
                                          src={frontThumb}
                                          alt={`${docItem.title} front`}
                                          referrerPolicy="no-referrer"
                                          className="h-14 w-24 object-cover rounded border border-slate-300"
                                        />
                                      )}
                                      {backThumb && (
                                        <img
                                          src={backThumb}
                                          alt={`${docItem.title} back`}
                                          referrerPolicy="no-referrer"
                                          className="h-14 w-24 object-cover rounded border border-slate-300"
                                        />
                                      )}
                                    </div>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveDocId(
                                      activeDocId === docItem.id ? null : docItem.id,
                                    );
                                    setDocRef(docItem.referenceNumber || '');
                                    setFrontImg(null);
                                    setBackImg(null);
                                    setDocError(null);
                                  }}
                                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0 self-start"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>
                                    {docItem.status === 'Missing'
                                      ? 'Upload Photo'
                                      : 'Update Photo'}
                                  </span>
                                </button>
                              </div>

                              {activeDocId === docItem.id && (
                                <form
                                  onSubmit={(e) => handleQuickDocUpload(e, docItem)}
                                  className="mt-3 pt-3 border-t border-slate-200 space-y-3"
                                >
                                  {docError && (
                                    <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-1.5">
                                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                                      <span>{docError}</span>
                                    </div>
                                  )}

                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                                    <div>
                                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                        {isNationalId
                                          ? 'National ID Front Photo (JPG/PNG)'
                                          : 'Document Photo (JPG/PNG)'}
                                      </label>
                                      <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer">
                                        <Camera className="w-3.5 h-3.5" />
                                        <span>
                                          {frontImg
                                            ? 'Photo Selected'
                                            : 'Choose Front Image'}
                                        </span>
                                        <input
                                          type="file"
                                          accept="image/jpeg,image/png,image/webp"
                                          onChange={(e) =>
                                            void handlePickStep2Image(
                                              e.target.files?.[0],
                                              docItem.id,
                                              'front',
                                              setFrontImg,
                                            )
                                          }
                                          className="sr-only"
                                        />
                                      </label>
                                      {frontImg && (
                                        <p className="font-mono text-[10px] text-emerald-700 mt-1 truncate">
                                          {frontImg.fileName} ({frontImg.dimensions})
                                        </p>
                                      )}
                                    </div>

                                    {isNationalId && (
                                      <div>
                                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                          National ID Back Photo (JPG/PNG)
                                        </label>
                                        <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer">
                                          <Camera className="w-3.5 h-3.5" />
                                          <span>
                                            {backImg
                                              ? 'Back Photo Selected'
                                              : 'Choose Back Image'}
                                          </span>
                                          <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={(e) =>
                                              void handlePickStep2Image(
                                                e.target.files?.[0],
                                                docItem.id,
                                                'back',
                                                setBackImg,
                                              )
                                            }
                                            className="sr-only"
                                          />
                                        </label>
                                        {backImg && (
                                          <p className="font-mono text-[10px] text-emerald-700 mt-1 truncate">
                                            {backImg.fileName} ({backImg.dimensions})
                                          </p>
                                        )}
                                      </div>
                                    )}

                                    <div>
                                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                        Document Reference / ID Number
                                      </label>
                                      <input
                                        type="text"
                                        required
                                        minLength={4}
                                        value={docRef}
                                        onChange={(e) => setDocRef(e.target.value)}
                                        placeholder="ID / Cert Number"
                                        className="w-full min-h-[40px] px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg"
                                      />
                                    </div>
                                  </div>

                                  <div className="flex justify-end">
                                    <button
                                      type="submit"
                                      disabled={busyAction === `doc_${docItem.id}`}
                                      className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                                    >
                                      {busyAction === `doc_${docItem.id}`
                                        ? 'Saving Verified Photo...'
                                        : 'Save Document Photos'}
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {!isCompleted && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={
                              needsPassportFee ||
                              coreDocsUploadedCount < 3 ||
                              busyAction === 'step2'
                            }
                            onClick={async () => {
                              setBusyAction('step2');
                              try {
                                await onCompleteStep(
                                  2,
                                  'Passport, National ID & Birth Certificate verified and packaged.',
                                );
                                setExpandedStep(3);
                              } finally {
                                setBusyAction(null);
                              }
                            }}
                            className="min-h-[42px] px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg cursor-pointer"
                          >
                            {needsPassportFee
                              ? 'Pay KSh 12,500 Passport Fee & Upload Docs to Continue'
                              : coreDocsUploadedCount < 3
                                ? `Upload all 3 required docs to continue (${coreDocsUploadedCount}/3)`
                                : 'Complete Document Review & Continue to Step 3'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step 3: Employer Submission & Work Permit */}
                  {isPaid && step.stepNumber === 3 && (
                    <div className="space-y-4">
                      <div className="text-xs text-slate-700 space-y-1">
                        <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-700" />
                          <span>Employer &amp; Labour Permit Filing Active</span>
                        </p>
                        <p>
                          We are coordinating your signed job offer with{' '}
                          <strong>{app.employer}</strong> and filing your{' '}
                          {app.sponsorshipType || 'Work Permit'} in {app.country}.
                        </p>
                      </div>
                      {!isCompleted && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={busyAction === 'step3'}
                            onClick={async () => {
                              setBusyAction('step3');
                              try {
                                await onCompleteStep(
                                  3,
                                  `Job contract signed and ${app.country} Entry Authorisation / Work Permit approved.`,
                                );
                                setExpandedStep(4);
                              } finally {
                                setBusyAction(null);
                              }
                            }}
                            className="min-h-[42px] px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                          >
                            Confirm Contract &amp; Permit Approved → Continue to Step 4
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step 4: Embassy Visa & Medical Clearance */}
                  {isPaid && step.stepNumber === 4 && (
                    <div className="space-y-4">
                      <div className="text-xs text-slate-700 space-y-1">
                        <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          <span>Embassy Type D / Work Visa &amp; Panel Medical Filing</span>
                        </p>
                        <p>
                          Your biometrics appointment and panel medical clearance packet for{' '}
                          {app.country} are active. Confirm below once your passport visa is stamped.
                        </p>
                      </div>
                      {!isCompleted && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={busyAction === 'step4'}
                            onClick={async () => {
                              setBusyAction('step4');
                              try {
                                await onCompleteStep(
                                  4,
                                  `Medical clearance passed and ${app.country} Work Visa stamped in passport.`,
                                );
                                setExpandedStep(5);
                              } finally {
                                setBusyAction(null);
                              }
                            }}
                            className="min-h-[42px] px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                          >
                            Confirm Visa Stamped → Continue to Step 5 Flight
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step 5: Flight Booking & Arrival Settlement */}
                  {isPaid && step.stepNumber === 5 && (
                    <form onSubmit={handleStep5Submit} className="space-y-4">
                      <div className="bg-[#064E3B] text-white rounded-lg px-4 py-3 text-xs flex items-center gap-2 font-medium">
                        <Plane className="w-4 h-4 text-emerald-300 shrink-0" />
                        <span>
                          Step 5 Open — Confirm your flight itinerary to {app.city},{' '}
                          {app.country} and complete arrival registration.
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Airline
                          </label>
                          <input
                            type="text"
                            required
                            value={airline}
                            onChange={(e) => setAirline(e.target.value)}
                            placeholder="e.g., Kenya Airways / Qatar Airways"
                            className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Flight # &amp; Booking PNR
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              required
                              value={flightNumber}
                              onChange={(e) => setFlightNumber(e.target.value)}
                              placeholder="AC873"
                              className="w-full min-h-[42px] px-2.5 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg"
                            />
                            <input
                              type="text"
                              required
                              value={bookingRef}
                              onChange={(e) => setBookingRef(e.target.value)}
                              placeholder="PNR"
                              className="w-full min-h-[42px] px-2.5 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Origin → Destination
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              required
                              value={originAirport}
                              onChange={(e) => setOriginAirport(e.target.value)}
                              placeholder="NBO"
                              className="w-full min-h-[42px] px-2.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                            />
                            <input
                              type="text"
                              required
                              value={destinationAirport}
                              onChange={(e) => setDestinationAirport(e.target.value)}
                              className="w-full min-h-[42px] px-2.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Departure Date
                          </label>
                          <input
                            type="date"
                            required
                            value={departureDate}
                            onChange={(e) => setDepartureDate(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1.5">
                            Arrival Date
                          </label>
                          <input
                            type="date"
                            required
                            value={arrivalDate}
                            onChange={(e) => setArrivalDate(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={busyAction === 'step5' || isCompleted}
                          className="min-h-[44px] px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg cursor-pointer"
                        >
                          {isCompleted
                            ? 'Flight Confirmed & Arrived'
                            : busyAction === 'step5'
                              ? 'Confirming...'
                              : 'Confirm Flight & Complete Relocation'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
