import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  APPLICATION_STAGES,
  buildFeeScheduleForJob,
  buildInitialVisaSteps,
  CORE_VAULT_DOCUMENTS,
} from '../data/visaTemplates';
import { clampNumber, clampStr, formatKes, sanitizeIdSegment } from './validation';
import type {
  ActivityLogItem,
  ApplicationStage,
  DocumentStatus,
  DocumentType,
  FeeItem,
  FlightBooking,
  FlightStatus,
  JobApplication,
  JobListing,
  UserProfile,
  VaultDocument,
  VisaStepItem,
  VisaStepStatus,
} from '../types/portal';

const DOC_ID_MAP: Record<DocumentType, string> = {
  'International Passport': 'doc_passport',
  'National ID': 'doc_national_id',
  'Birth Certificate': 'doc_birth_certificate',
  'Police Clearance': 'doc_police_clearance',
  'Medical Fitness Report': 'doc_medical_report',
  'Trade / Skill Certificate': 'doc_trade_certificate',
  'CV / Resume': 'doc_cv_resume',
  'Employment Reference': 'doc_employment_reference',
};

export async function ensureUserWorkspaceInitialized(user: User): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const displayName = clampStr(user.displayName || 'Applicant', 120);
      const email = clampStr(user.email || '', 160);
      const initialProfile: Record<string, unknown> = {
        uid: user.uid,
        fullName: displayName.length >= 2 ? displayName : 'Applicant',
        email,
        nationality: 'Kenya',
        targetRegion: 'Canada',
        primarySector: 'Hospitality & Hotel',
        experienceYears: 2,
        phone: '',
        passportNumber: '',
        passportExpiry: '',
        nationalIdNumber: '',
        educationLevel: 'Secondary / Vocational Diploma',
        languages: 'English (Fluent)',
        skillsSummary: '',
        emergencyContactName: '',
        emergencyContactPhone: '',
        relocationFormCompleted: false,
        onboardingCompleted: false,
        hasPassport: false,
        passportFeeStatus: 'Not Needed',
        passportFeeAmount: 12500,
        passportFeeRef: '',
        passportFeePaidDate: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL) {
        initialProfile.photoUrl = clampStr(user.photoURL, 500);
      }
      await setDoc(userRef, initialProfile);
    }

    const docsQuery = query(
      collection(db, 'users', user.uid, 'documents'),
      where('ownerId', '==', user.uid),
      limit(10),
    );
    const docsSnap = await getDocs(docsQuery);
    if (docsSnap.empty) {
      const batch = writeBatch(db);
      for (const item of CORE_VAULT_DOCUMENTS) {
        const docId = DOC_ID_MAP[item.docType];
        const ref = doc(db, 'users', user.uid, 'documents', docId);
        batch.set(ref, {
          ownerId: user.uid,
          docType: item.docType,
          title: clampStr(item.title, 120),
          status: 'Missing',
          referenceNumber: '',
          issueDate: '',
          expiryDate: '',
          fileName: '',
          fileSizeLabel: '',
          backFileName: '',
          backFileSizeLabel: '',
          imageDimensions: '',
          imageFingerprint: '',
          officerNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path),
  );
}

export function subscribeDocuments(
  uid: string,
  onData: (docs: VaultDocument[]) => void,
): Unsubscribe {
  const path = `users/${uid}/documents`;
  const q = query(
    collection(db, 'users', uid, 'documents'),
    where('ownerId', '==', uid),
    limit(20),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VaultDocument, 'id'>) })),
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeApplications(
  uid: string,
  onData: (apps: JobApplication[]) => void,
): Unsubscribe {
  const path = `users/${uid}/applications`;
  const q = query(
    collection(db, 'users', uid, 'applications'),
    where('ownerId', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<JobApplication, 'id'>),
      }));
      items.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeFees(
  uid: string,
  onData: (fees: FeeItem[]) => void,
): Unsubscribe {
  const path = `users/${uid}/fees`;
  const q = query(
    collection(db, 'users', uid, 'fees'),
    where('ownerId', '==', uid),
    limit(150),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FeeItem, 'id'>),
      }));
      items.sort((a, b) => a.stepNumber - b.stepNumber);
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeFlights(
  uid: string,
  onData: (flights: FlightBooking[]) => void,
): Unsubscribe {
  const path = `users/${uid}/flights`;
  const q = query(
    collection(db, 'users', uid, 'flights'),
    where('ownerId', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FlightBooking, 'id'>),
        })),
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function saveUserProfile(
  uid: string,
  updates: Partial<UserProfile>,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      fullName: clampStr(updates.fullName || 'Applicant', 120),
      email: clampStr(updates.email || '', 160),
      nationality: clampStr(updates.nationality || 'Kenya', 80),
      targetRegion: updates.targetRegion || 'Canada',
      primarySector: clampStr(updates.primarySector || 'Hospitality & Hotel', 80),
      experienceYears: clampNumber(Number(updates.experienceYears ?? 0), 0, 60),
      phone: clampStr(updates.phone, 40),
      passportNumber: clampStr(updates.passportNumber, 40),
      passportExpiry: clampStr(updates.passportExpiry, 20),
      nationalIdNumber: clampStr(updates.nationalIdNumber, 40),
      educationLevel: clampStr(updates.educationLevel, 80),
      languages: clampStr(updates.languages, 160),
      skillsSummary: clampStr(updates.skillsSummary, 600),
      emergencyContactName: clampStr(updates.emergencyContactName, 120),
      emergencyContactPhone: clampStr(updates.emergencyContactPhone, 40),
      relocationFormCompleted: Boolean(updates.relocationFormCompleted),
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.onboardingCompleted === 'boolean') {
      payload.onboardingCompleted = updates.onboardingCompleted;
    }
    if (typeof updates.hasPassport === 'boolean') {
      payload.hasPassport = updates.hasPassport;
    }
    if (updates.passportFeeStatus) {
      payload.passportFeeStatus = updates.passportFeeStatus;
    }
    if (typeof updates.passportFeeAmount === 'number') {
      payload.passportFeeAmount = clampNumber(updates.passportFeeAmount, 0, 500000);
    }
    if (typeof updates.passportFeeRef === 'string') {
      payload.passportFeeRef = clampStr(updates.passportFeeRef, 80);
    }
    if (typeof updates.passportFeePaidDate === 'string') {
      payload.passportFeePaidDate = clampStr(updates.passportFeePaidDate, 32);
    }
    if (updates.fluencyLanguage !== undefined) {
      payload.fluencyLanguage = clampStr(updates.fluencyLanguage, 40);
    }
    if (typeof updates.fluencyScore === 'number') {
      payload.fluencyScore = clampNumber(updates.fluencyScore, 0, 100);
    }
    if (updates.fluencyLevel !== undefined) {
      payload.fluencyLevel = clampStr(updates.fluencyLevel, 40);
    }
    if (typeof updates.voiceAudioDurationSec === 'number') {
      payload.voiceAudioDurationSec = clampNumber(updates.voiceAudioDurationSec, 0, 600);
    }
    if (updates.voiceAudioSizeLabel !== undefined) {
      payload.voiceAudioSizeLabel = clampStr(updates.voiceAudioSizeLabel, 64);
    }
    if (updates.voiceStatementSummary !== undefined) {
      payload.voiceStatementSummary = clampStr(updates.voiceStatementSummary, 400);
    }
    if (updates.voiceRecordedAt !== undefined) {
      payload.voiceRecordedAt = clampStr(updates.voiceRecordedAt, 40);
    }
    if (updates.voiceReviewStatus !== undefined) {
      payload.voiceReviewStatus = updates.voiceReviewStatus;
    }

    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveLanguageFluencyResult(
  uid: string,
  payload: {
    fluencyLanguage: string;
    fluencyScore: number;
    fluencyLevel: string;
    voiceAudioDurationSec: number;
    voiceAudioSizeLabel: string;
    voiceStatementSummary: string;
    voiceRecordedAt: string;
    voiceReviewStatus: 'Submitted' | 'Approved' | 'Retake Requested';
  },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fluencyLanguage: clampStr(payload.fluencyLanguage, 40),
      fluencyScore: clampNumber(payload.fluencyScore, 0, 100),
      fluencyLevel: clampStr(payload.fluencyLevel, 40),
      voiceAudioDurationSec: clampNumber(payload.voiceAudioDurationSec, 0, 600),
      voiceAudioSizeLabel: clampStr(payload.voiceAudioSizeLabel, 64),
      voiceStatementSummary: clampStr(payload.voiceStatementSummary, 400),
      voiceRecordedAt: clampStr(payload.voiceRecordedAt, 40),
      voiceReviewStatus: payload.voiceReviewStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateApplicantProfile(
  uid: string,
  updates: Partial<UserProfile>,
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.fullName !== undefined) {
    payload.fullName = clampStr(updates.fullName, 120);
  }
  if (updates.phone !== undefined) {
    payload.phone = clampStr(updates.phone, 40);
  }
  if (updates.nationality !== undefined) {
    payload.nationality = clampStr(updates.nationality, 80);
  }
  if (updates.targetRegion !== undefined) {
    payload.targetRegion = updates.targetRegion;
  }
  if (updates.primarySector !== undefined) {
    payload.primarySector = clampStr(updates.primarySector, 80);
  }
  if (typeof updates.experienceYears === 'number') {
    payload.experienceYears = clampNumber(updates.experienceYears, 0, 60);
  }
  if (updates.nationalIdNumber !== undefined) {
    payload.nationalIdNumber = clampStr(updates.nationalIdNumber, 40);
  }
  if (typeof updates.hasPassport === 'boolean') {
    payload.hasPassport = updates.hasPassport;
  }
  if (updates.passportNumber !== undefined) {
    payload.passportNumber = clampStr(updates.passportNumber, 40);
  }
  if (updates.passportExpiry !== undefined) {
    payload.passportExpiry = clampStr(updates.passportExpiry, 20);
  }
  if (updates.languages !== undefined) {
    payload.languages = clampStr(updates.languages, 160);
  }
  if (updates.educationLevel !== undefined) {
    payload.educationLevel = clampStr(updates.educationLevel, 80);
  }
  if (updates.voiceReviewStatus !== undefined) {
    payload.voiceReviewStatus = updates.voiceReviewStatus;
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function payPassportProcessingFee(
  uid: string,
  paymentRef?: string,
  profileUpdates?: Partial<UserProfile>,
): Promise<void> {
  const path = `users/${uid}`;
  const refCode = clampStr(
    paymentRef || `MPESA-PASS-${Math.floor(10000 + Math.random() * 90000)}`,
    80,
  );
  const paidDate = new Date().toISOString().slice(0, 10);
  try {
    const batch = writeBatch(db);
    const userPayload: Record<string, unknown> = {
      hasPassport: false,
      passportFeeStatus: 'Paid',
      passportFeeAmount: 12500,
      passportFeeRef: refCode,
      passportFeePaidDate: paidDate,
      onboardingCompleted: true,
      updatedAt: serverTimestamp(),
    };

    if (profileUpdates) {
      if (profileUpdates.fullName) {
        userPayload.fullName = clampStr(profileUpdates.fullName, 120);
      }
      if (profileUpdates.email) {
        userPayload.email = clampStr(profileUpdates.email, 160);
      }
      if (profileUpdates.phone !== undefined) {
        userPayload.phone = clampStr(profileUpdates.phone, 40);
      }
      if (profileUpdates.nationality) {
        userPayload.nationality = clampStr(profileUpdates.nationality, 80);
      }
      if (profileUpdates.targetRegion) {
        userPayload.targetRegion = profileUpdates.targetRegion;
      }
      if (profileUpdates.primarySector) {
        userPayload.primarySector = clampStr(profileUpdates.primarySector, 80);
      }
      if (typeof profileUpdates.experienceYears === 'number') {
        userPayload.experienceYears = clampNumber(profileUpdates.experienceYears, 0, 60);
      }
      userPayload.passportNumber = '';
      userPayload.passportExpiry = '';
    }

    batch.update(doc(db, 'users', uid), userPayload);
    batch.update(doc(db, 'users', uid, 'documents', 'doc_passport'), {
      status: 'Under Review',
      officerNote: clampStr(
        `Passport processing fee paid (KSh 12,500 · Ref: ${refCode}). eCitizen application in progress.`,
        300,
      ),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function uploadVaultDocument(
  uid: string,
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
): Promise<void> {
  const path = `users/${uid}/documents/${docId}`;
  try {
    const updateData: Record<string, unknown> = {
      title: clampStr(payload.title, 120),
      status: payload.status || 'Uploaded',
      referenceNumber: clampStr(payload.referenceNumber, 64),
      issueDate: clampStr(payload.issueDate, 20),
      expiryDate: clampStr(payload.expiryDate, 20),
      fileName: clampStr(payload.fileName, 160),
      fileSizeLabel: clampStr(payload.fileSizeLabel, 32),
      updatedAt: serverTimestamp(),
    };
    if (payload.backFileName !== undefined) {
      updateData.backFileName = clampStr(payload.backFileName, 160);
    }
    if (payload.backFileSizeLabel !== undefined) {
      updateData.backFileSizeLabel = clampStr(payload.backFileSizeLabel, 32);
    }
    if (payload.imageDimensions !== undefined) {
      updateData.imageDimensions = clampStr(payload.imageDimensions, 40);
    }
    if (payload.imageFingerprint !== undefined) {
      updateData.imageFingerprint = clampStr(payload.imageFingerprint, 80);
    }

    await updateDoc(doc(db, 'users', uid, 'documents', docId), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function simulateDocumentOfficerReview(
  uid: string,
  docId: string,
  status: DocumentStatus,
  officerNote: string,
): Promise<void> {
  const path = `users/${uid}/documents/${docId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'documents', docId), {
      status,
      officerNote: clampStr(officerNote, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitOneClickApplication(
  uid: string,
  job: JobListing,
  applicantName: string,
): Promise<string> {
  const suffix = Date.now().toString(36);
  const appId = sanitizeIdSegment(`app_${job.id}_${suffix}`);
  const caseNumber = `DP-${new Date().getFullYear()}-${suffix.slice(-5).toUpperCase()}`;
  const path = `users/${uid}/applications/${appId}`;

  const visaSteps = buildInitialVisaSteps(job.country);
  const nowIso = new Date().toISOString();
  const initialLog: ActivityLogItem[] = [
    {
      id: `log_${suffix}`,
      timestampIso: nowIso,
      actor: 'Applicant',
      title: 'Role Selected · Step 1 Ready',
      detail: `${applicantName} selected ${job.title} (${job.employer}). Pay the Step 1 fee to unlock the guided Application Form.`,
    },
  ];

  try {
    const batch = writeBatch(db);
    const appRef = doc(db, 'users', uid, 'applications', appId);
    batch.set(appRef, {
      ownerId: uid,
      jobId: job.id,
      jobTitle: clampStr(job.title, 120),
      employer: clampStr(job.employer, 120),
      country: clampStr(job.country, 64),
      city: clampStr(job.city, 64),
      sector: clampStr(job.sector, 80),
      salaryLabel: clampStr(job.salaryLabel, 64),
      sponsorshipType: clampStr(job.sponsorshipType, 80),
      caseNumber,
      stage: 'Submitted',
      progressPercent: 5,
      nextActionLabel: 'Pay Step 1 fee to unlock the Application Form',
      officerSummary: 'Case opened. Complete Step 1 payment to access your application form and coordinator support.',
      visaSteps,
      activityLog: initialLog,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const feeTemplates = buildFeeScheduleForJob(job.region, job.currency, job.flightCovered);
    feeTemplates.forEach((tpl, idx) => {
      const feeId = sanitizeIdSegment(`fee_${appId}_${idx + 1}`);
      const feeRef = doc(db, 'users', uid, 'fees', feeId);
      batch.set(feeRef, {
        ownerId: uid,
        applicationId: appId,
        stepNumber: tpl.stepNumber,
        stepLabel: clampStr(tpl.stepLabel, 100),
        feeLabel: clampStr(tpl.feeLabel, 120),
        category: tpl.category,
        amount: tpl.amount,
        currency: tpl.currency,
        payer: tpl.payer,
        status: 'Pending',
        paymentReference: '',
        paidDate: '',
        notes: clampStr(tpl.notes, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const flightId = sanitizeIdSegment(`flt_${appId}`);
    const flightRef = doc(db, 'users', uid, 'flights', flightId);
    batch.set(flightRef, {
      ownerId: uid,
      applicationId: appId,
      airline: 'Pending Step 5 Flight Booking',
      flightNumber: 'TBD',
      originAirport: 'Home International Airport',
      destinationAirport: `${job.city} Intl Airport`,
      departureDate: 'Pending Step 4 Visa',
      arrivalDate: 'Pending Step 4 Visa',
      bookingRef: 'PENDING',
      status: 'Not Scheduled',
      baggageAllowance: '2 x 23kg Checked',
      transitCity: 'Direct / 1-Stop Hub',
      terminalNotes: 'Unlocks in Step 5 after Embassy Visa approval.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return appId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function payStepFeeAndUnlock(
  uid: string,
  app: JobApplication,
  fee: FeeItem,
  paymentReference: string,
): Promise<void> {
  const refCode = clampStr(
    paymentReference || `PAY-${Date.now().toString().slice(-6)}`,
    80,
  );
  const paidDate = new Date().toISOString().slice(0, 10);

  const updatedSteps = app.visaSteps.map((s) =>
    s.stepNumber === fee.stepNumber && s.status === 'Not Started'
      ? { ...s, status: 'In Progress' as VisaStepStatus }
      : s,
  );

  const newLogItem: ActivityLogItem = {
    id: `log_${Date.now().toString(36)}`,
    timestampIso: new Date().toISOString(),
    actor: 'Applicant',
    title: `Step ${fee.stepNumber} Unlocked (${formatKes(fee.amount, fee.currency)} Paid)`,
    detail: `M-Pesa / digital reference ${refCode} confirmed for "${fee.feeLabel}". Step ${fee.stepNumber} guidance is now unlocked.`,
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'fees', fee.id), {
      status: 'Paid',
      paymentReference: refCode,
      paidDate,
      notes: clampStr(`Paid to unlock Step ${fee.stepNumber}`, 240),
      updatedAt: serverTimestamp(),
    });

    if (app.stage !== 'Arrived & Settled') {
      const nextProgress = Math.max(app.progressPercent, fee.stepNumber * 15);
      batch.update(doc(db, 'users', uid, 'applications', app.id), {
        progressPercent: Math.min(95, nextProgress),
        nextActionLabel: clampStr(
          `Complete Step ${fee.stepNumber}: ${updatedSteps.find((s) => s.stepNumber === fee.stepNumber)?.title || ''}`,
          160,
        ),
        visaSteps: updatedSteps,
        activityLog: [newLogItem, ...app.activityLog].slice(0, 24),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/fees/${fee.id}`);
  }
}

export async function completeStepAndAdvance(
  uid: string,
  app: JobApplication,
  stepNumber: number,
  summaryNote: string,
): Promise<void> {
  const path = `users/${uid}/applications/${app.id}`;
  const totalSteps = app.visaSteps.length;
  const stageByStep: Record<number, ApplicationStage> = {
    1: 'Document Screening',
    2: 'Employer Shortlisted',
    3: 'Job Offer Signed',
    4: 'Visa & Permit Filing',
    5: 'Arrived & Settled',
  };

  const updatedSteps = app.visaSteps.map((step) => {
    if (step.stepNumber === stepNumber) {
      return {
        ...step,
        status: 'Completed' as VisaStepStatus,
        completedDate: new Date().toISOString().slice(0, 10),
        officerNote: clampStr(summaryNote, 200),
      };
    }
    if (step.stepNumber === stepNumber + 1 && step.status === 'Not Started') {
      return {
        ...step,
        status: 'In Progress' as VisaStepStatus,
      };
    }
    return step;
  });

  const completedCount = updatedSteps.filter((s) => s.status === 'Completed').length;
  const progressPercent = Math.min(
    100,
    Math.round((completedCount / Math.max(1, totalSteps)) * 100),
  );
  const nextStage = stageByStep[Math.min(5, stepNumber)] || app.stage;
  const nextStepObj = updatedSteps.find((s) => s.stepNumber === stepNumber + 1);

  const newLog: ActivityLogItem = {
    id: `log_${Date.now().toString(36)}`,
    timestampIso: new Date().toISOString(),
    actor: stepNumber >= 3 ? 'Visa Officer' : 'Applicant',
    title: `Step ${stepNumber} Completed`,
    detail: clampStr(summaryNote, 220),
  };

  try {
    await updateDoc(doc(db, 'users', uid, 'applications', app.id), {
      stage: nextStage,
      progressPercent,
      nextActionLabel: nextStepObj
        ? clampStr(`Next: Pay & complete Step ${nextStepObj.stepNumber} (${nextStepObj.title})`, 160)
        : 'All 5 relocation milestones completed',
      officerSummary: clampStr(summaryNote, 400),
      visaSteps: updatedSteps,
      activityLog: [newLog, ...app.activityLog].slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function simulateApplicationStageAdvance(
  uid: string,
  app: JobApplication,
  targetStage: ApplicationStage,
  officerNote: string,
): Promise<void> {
  const path = `users/${uid}/applications/${app.id}`;
  const stageIdx = APPLICATION_STAGES.indexOf(targetStage);
  const progressMap: Record<ApplicationStage, number> = {
    'Submitted': 10,
    'Document Screening': 25,
    'Employer Shortlisted': 45,
    'Job Offer Signed': 60,
    'Visa & Permit Filing': 80,
    'Flight Scheduled': 90,
    'Arrived & Settled': 100,
  };

  const nextActionMap: Record<ApplicationStage, string> = {
    'Submitted': 'Pay Step 1 fee to unlock the Application Form',
    'Document Screening': 'Officer reviewing Passport, ID & Birth Certificate',
    'Employer Shortlisted': 'Employer preparing job offer & work permit filing',
    'Job Offer Signed': 'Proceed to Step 4 Embassy Visa & Medical clearance',
    'Visa & Permit Filing': 'Visa stamped — proceed to Step 5 Flight Booking',
    'Flight Scheduled': 'Flight confirmed — prepare for arrival registration',
    'Arrived & Settled': 'All relocation milestones completed',
  };

  const updatedVisaSteps: VisaStepItem[] = app.visaSteps.map((step) => {
    let status: VisaStepStatus = step.status;
    if (stageIdx >= 1 && step.stepNumber === 1) status = 'Completed';
    if (stageIdx >= 2 && step.stepNumber <= 2) status = 'Completed';
    if (stageIdx >= 4 && step.stepNumber <= 3) status = 'Completed';
    if (stageIdx >= 5 && step.stepNumber <= 4) status = 'Completed';
    if (stageIdx === 6) status = 'Completed';

    return {
      ...step,
      status,
      completedDate:
        status === 'Completed' && !step.completedDate
          ? new Date().toISOString().slice(0, 10)
          : step.completedDate || '',
    };
  });

  const newEntry: ActivityLogItem = {
    id: `log_${Date.now().toString(36)}`,
    timestampIso: new Date().toISOString(),
    actor: stageIdx >= 4 ? 'Visa Officer' : 'Employer',
    title: `Stage Updated: ${targetStage}`,
    detail: clampStr(
      officerNote || `Case ${app.caseNumber} moved to ${targetStage}.`,
      220,
    ),
  };

  try {
    await updateDoc(doc(db, 'users', uid, 'applications', app.id), {
      stage: targetStage,
      progressPercent: progressMap[targetStage],
      nextActionLabel: nextActionMap[targetStage],
      officerSummary: clampStr(officerNote || nextActionMap[targetStage], 400),
      visaSteps: updatedVisaSteps,
      activityLog: [newEntry, ...app.activityLog].slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateVisaStepStatus(
  uid: string,
  app: JobApplication,
  stepNumber: number,
  newStatus: VisaStepStatus,
  note?: string,
): Promise<void> {
  const path = `users/${uid}/applications/${app.id}`;
  const updatedSteps = app.visaSteps.map((step) =>
    step.stepNumber === stepNumber
      ? {
          ...step,
          status: newStatus,
          completedDate:
            newStatus === 'Completed' ? new Date().toISOString().slice(0, 10) : '',
          officerNote: note ? clampStr(note, 200) : step.officerNote || '',
        }
      : step,
  );

  const completedCount = updatedSteps.filter((s) => s.status === 'Completed').length;
  const inProgressCount = updatedSteps.filter((s) => s.status === 'In Progress').length;
  const computedProgress = Math.min(
    100,
    Math.max(
      10,
      Math.round(
        ((completedCount + inProgressCount * 0.4) / Math.max(1, updatedSteps.length)) *
          100,
      ),
    ),
  );

  const targetStep = updatedSteps.find((s) => s.stepNumber === stepNumber);
  const newLogItem: ActivityLogItem = {
    id: `log_${Date.now().toString(36)}`,
    timestampIso: new Date().toISOString(),
    actor: 'Visa Officer',
    title: `Step ${stepNumber} (${targetStep?.title || 'Milestone'}): ${newStatus}`,
    detail: clampStr(
      note || `Milestone step ${stepNumber} updated to ${newStatus}.`,
      220,
    ),
  };

  try {
    await updateDoc(doc(db, 'users', uid, 'applications', app.id), {
      progressPercent: computedProgress,
      nextActionLabel: clampStr(
        updatedSteps.find((s) => s.status !== 'Completed')?.title ||
          'All relocation steps completed',
        160,
      ),
      visaSteps: updatedSteps,
      activityLog: [newLogItem, ...app.activityLog].slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordFeePayment(
  uid: string,
  feeId: string,
  paymentReference: string,
  notes: string,
): Promise<void> {
  const path = `users/${uid}/fees/${feeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'fees', feeId), {
      status: 'Paid',
      paymentReference: clampStr(paymentReference || `TXN-${Date.now().toString().slice(-6)}`, 80),
      paidDate: new Date().toISOString().slice(0, 10),
      notes: clampStr(notes, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveFlightItinerary(
  uid: string,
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
): Promise<void> {
  const path = `users/${uid}/flights/${flightId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'flights', flightId), {
      airline: clampStr(payload.airline, 80),
      flightNumber: clampStr(payload.flightNumber, 24),
      originAirport: clampStr(payload.originAirport, 80),
      destinationAirport: clampStr(payload.destinationAirport, 80),
      departureDate: clampStr(payload.departureDate, 40),
      arrivalDate: clampStr(payload.arrivalDate, 40),
      bookingRef: clampStr(payload.bookingRef, 32),
      status: payload.status,
      baggageAllowance: clampStr(payload.baggageAllowance, 64),
      transitCity: clampStr(payload.transitCity, 80),
      terminalNotes: clampStr(payload.terminalNotes, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteApplicationAndLinkedRecords(
  uid: string,
  appId: string,
  fees: FeeItem[],
  flights: FlightBooking[],
): Promise<void> {
  const path = `users/${uid}/applications/${appId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'applications', appId));
    fees
      .filter((f) => f.applicationId === appId)
      .forEach((f) => batch.delete(doc(db, 'users', uid, 'fees', f.id)));
    flights
      .filter((fl) => fl.applicationId === appId)
      .forEach((fl) => batch.delete(doc(db, 'users', uid, 'flights', fl.id)));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removeDocumentRecord(uid: string, docId: string): Promise<void> {
  const path = `users/${uid}/documents/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'documents', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export const ADMIN_EMAIL = 'j0381221@gmail.com';

export interface AdminApplicantRecord {
  uid: string;
  profile: UserProfile;
  documents: VaultDocument[];
  applications: JobApplication[];
  fees: FeeItem[];
}

export async function loadAdminWorkspaceRecords(): Promise<AdminApplicantRecord[]> {
  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(35)));
    const records = await Promise.all(
      usersSnap.docs.map(async (uDoc) => {
        const uid = uDoc.id;
        const profile = uDoc.data() as UserProfile;
        const [docsSnap, appsSnap, feesSnap] = await Promise.all([
          getDocs(query(collection(db, 'users', uid, 'documents'), limit(15))),
          getDocs(query(collection(db, 'users', uid, 'applications'), limit(15))),
          getDocs(query(collection(db, 'users', uid, 'fees'), limit(40))),
        ]);

        const documents = docsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<VaultDocument, 'id'>),
        }));
        const applications = appsSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<JobApplication, 'id'>),
          }))
          .sort(
            (a, b) =>
              (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0),
          );
        const fees = feesSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FeeItem, 'id'>),
          }))
          .sort((a, b) => a.stepNumber - b.stepNumber);

        return { uid, profile, documents, applications, fees };
      }),
    );

    records.sort((a, b) => {
      const aTime = a.profile.updatedAt?.toMillis?.() || 0;
      const bTime = b.profile.updatedAt?.toMillis?.() || 0;
      return bTime - aTime;
    });
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function logAdminOutreachNote(
  uid: string,
  app: JobApplication,
  channel: 'WhatsApp' | 'Phone Call' | 'Email',
  messageSummary: string,
): Promise<void> {
  const path = `users/${uid}/applications/${app.id}`;
  const entry: ActivityLogItem = {
    id: `log_${Date.now().toString(36)}`,
    timestampIso: new Date().toISOString(),
    actor: 'Visa Officer',
    title: `Admin Quick Action: ${channel} Sent`,
    detail: clampStr(messageSummary, 220),
  };
  try {
    await updateDoc(doc(db, 'users', uid, 'applications', app.id), {
      officerSummary: clampStr(`${channel} outreach: ${messageSummary}`, 400),
      activityLog: [entry, ...app.activityLog].slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeFirestoreJobs(
  onData: (jobs: JobListing[]) => void,
): Unsubscribe {
  let activeJobs: JobListing[] = [];
  let hiddenJobs: JobListing[] = [];

  const emitMerged = () => {
    const byId = new Map<string, JobListing>();
    activeJobs.forEach((j) => byId.set(j.id, j));
    hiddenJobs.forEach((j) => byId.set(j.id, j));
    onData(Array.from(byId.values()));
  };

  const activeQuery = query(
    collection(db, 'jobs'),
    where('status', '==', 'Active'),
    limit(100),
  );
  const hiddenQuery = query(
    collection(db, 'jobs'),
    where('status', '==', 'Hidden'),
    limit(100),
  );

  const unsubActive = onSnapshot(
    activeQuery,
    (snap) => {
      activeJobs = snap.docs.map((d) => d.data() as JobListing);
      emitMerged();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'jobs'),
  );

  const unsubHidden = onSnapshot(
    hiddenQuery,
    (snap) => {
      hiddenJobs = snap.docs.map((d) => d.data() as JobListing);
      emitMerged();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'jobs'),
  );

  return () => {
    unsubActive();
    unsubHidden();
  };
}

export function mergeJobsCatalog(
  baseCatalog: JobListing[],
  firestoreOverrides: JobListing[],
): JobListing[] {
  const overrideMap = new Map<string, JobListing>();
  const customNewJobs: JobListing[] = [];

  const baseIds = new Set(baseCatalog.map((j) => j.id));
  firestoreOverrides.forEach((item) => {
    overrideMap.set(item.id, item);
    if (!baseIds.has(item.id) && item.status !== 'Hidden') {
      customNewJobs.push(item);
    }
  });

  const mergedBase = baseCatalog
    .map((baseJob) => overrideMap.get(baseJob.id) || baseJob)
    .filter((job) => job.status !== 'Hidden');

  return [...customNewJobs, ...mergedBase];
}

export async function upsertAdminJobListing(
  job: Omit<JobListing, 'status'>,
  isExistingOverride: boolean,
): Promise<void> {
  const cleanId = sanitizeIdSegment(job.id);
  const path = `jobs/${cleanId}`;
  try {
    const ref = doc(db, 'jobs', cleanId);
    const snap = isExistingOverride ? await getDoc(ref) : null;
    const basePayload = {
      id: cleanId,
      title: clampStr(job.title, 120),
      employer: clampStr(job.employer, 120),
      region: job.region,
      country: clampStr(job.country, 64),
      city: clampStr(job.city, 64),
      sector: job.sector,
      salaryMin: clampNumber(job.salaryMin, 0, 1000000),
      salaryMax: clampNumber(Math.max(job.salaryMin, job.salaryMax), 0, 1000000),
      currency: job.currency,
      salaryLabel: clampStr(job.salaryLabel, 64),
      sponsorshipType: clampStr(job.sponsorshipType, 80),
      processingWindow: clampStr(job.processingWindow, 40),
      minExperienceYears: clampNumber(job.minExperienceYears, 0, 60),
      languageRequirement: clampStr(job.languageRequirement, 80),
      housingIncluded: Boolean(job.housingIncluded),
      flightCovered: Boolean(job.flightCovered),
      requiredDocs: job.requiredDocs.slice(0, 12),
      dutiesSummary: clampStr(job.dutiesSummary, 600),
      openingsCount: clampNumber(job.openingsCount, 0, 5000),
      status: 'Active' as const,
      updatedAt: serverTimestamp(),
    };

    if (snap && snap.exists()) {
      await updateDoc(ref, basePayload);
    } else {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function hideOrDeleteJobListing(
  job: JobListing,
  isBuiltInCatalogJob: boolean,
): Promise<void> {
  const cleanId = sanitizeIdSegment(job.id);
  const path = `jobs/${cleanId}`;
  try {
    const ref = doc(db, 'jobs', cleanId);
    if (isBuiltInCatalogJob) {
      const snap = await getDoc(ref);
      const hiddenPayload = {
        id: cleanId,
        title: clampStr(job.title, 120),
        employer: clampStr(job.employer, 120),
        region: job.region,
        country: clampStr(job.country, 64),
        city: clampStr(job.city, 64),
        sector: job.sector,
        salaryMin: clampNumber(job.salaryMin, 0, 1000000),
        salaryMax: clampNumber(Math.max(job.salaryMin, job.salaryMax), 0, 1000000),
        currency: job.currency,
        salaryLabel: clampStr(job.salaryLabel, 64),
        status: 'Hidden' as const,
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        await updateDoc(ref, hiddenPayload);
      } else {
        await setDoc(ref, {
          ...hiddenPayload,
          createdAt: serverTimestamp(),
        });
      }
    } else {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
