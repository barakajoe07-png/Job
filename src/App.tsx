/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminDashboardView } from './components/AdminDashboardView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { JobsDirectoryView } from './components/JobsDirectoryView';
import { LanguageFluencyTestView } from './components/LanguageFluencyTestView';
import { PassportOnboardingGate } from './components/PassportOnboardingGate';
import { ProfileVaultView } from './components/ProfileVaultView';
import { SignInGate } from './components/SignInGate';
import { SubmissionsView } from './components/SubmissionsView';
import { type NavSection, WorkspaceLayout } from './components/WorkspaceLayout';
import { JOBS_CATALOG } from './data/jobsCatalog';
import { auth, signOutUser, testFirestoreConnection } from './lib/firebase';
import {
  ADMIN_EMAIL,
  completeStepAndAdvance,
  deleteApplicationAndLinkedRecords,
  ensureUserWorkspaceInitialized,
  mergeJobsCatalog,
  payPassportProcessingFee,
  payStepFeeAndUnlock,
  saveFlightItinerary,
  saveLanguageFluencyResult,
  saveUserProfile,
  simulateApplicationStageAdvance,
  simulateDocumentOfficerReview,
  submitOneClickApplication,
  subscribeApplications,
  subscribeDocuments,
  subscribeFees,
  subscribeFirestoreJobs,
  subscribeFlights,
  subscribeUserProfile,
  uploadVaultDocument,
} from './lib/firestoreService';
import type {
  ApplicationStage,
  DocumentStatus,
  FeeItem,
  FlightBooking,
  FlightStatus,
  JobApplication,
  JobListing,
  UserProfile,
  VaultDocument,
} from './types/portal';

function PortalShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [fees, setFees] = useState<FeeItem[]>([]);
  const [flights, setFlights] = useState<FlightBooking[]>([]);
  const [firestoreJobs, setFirestoreJobs] = useState<JobListing[]>([]);

  useEffect(() => {
    void testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setWorkspaceReady(false);
        setProfile(null);
        setDocuments([]);
        setApplications([]);
        setFees([]);
        setFlights([]);
        setFirestoreJobs([]);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    const uid = user.uid;

    let unsubProfile: (() => void) | undefined;
    let unsubDocs: (() => void) | undefined;
    let unsubApps: (() => void) | undefined;
    let unsubFees: (() => void) | undefined;
    let unsubFlights: (() => void) | undefined;
    let unsubJobs: (() => void) | undefined;

    ensureUserWorkspaceInitialized(user).then(() => {
      if (!active) return;
      unsubProfile = subscribeUserProfile(uid, setProfile);
      unsubDocs = subscribeDocuments(uid, setDocuments);
      unsubApps = subscribeApplications(uid, setApplications);
      unsubFees = subscribeFees(uid, setFees);
      unsubFlights = subscribeFlights(uid, setFlights);
      unsubJobs = subscribeFirestoreJobs(setFirestoreJobs);
      setWorkspaceReady(true);
    });

    return () => {
      active = false;
      unsubProfile?.();
      unsubDocs?.();
      unsubApps?.();
      unsubFees?.();
      unsubFlights?.();
      unsubJobs?.();
    };
  }, [authReady, user]);

  const liveJobs = useMemo(
    () => mergeJobsCatalog(JOBS_CATALOG, firestoreJobs),
    [firestoreJobs],
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-900">DiasporaPath</p>
          <p className="text-xs text-slate-500">Verifying secure session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInGate />;
  }

  if (!workspaceReady || !profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-900">DiasporaPath</p>
          <p className="text-xs text-slate-500">Loading your relocation workspace...</p>
        </div>
      </div>
    );
  }

  if (!profile.onboardingCompleted) {
    return (
      <PassportOnboardingGate
        uid={user.uid}
        profile={profile}
        onCompleteWithPassport={async (updates, idDoc, passportDoc) => {
          await saveUserProfile(user.uid, updates);
          await uploadVaultDocument(user.uid, 'doc_national_id', idDoc);
          if (passportDoc) {
            await uploadVaultDocument(user.uid, 'doc_passport', passportDoc);
          }
        }}
        onCompleteWithoutPassportAndPay={async (updates, refCode, idDoc) => {
          await uploadVaultDocument(user.uid, 'doc_national_id', idDoc);
          await payPassportProcessingFee(user.uid, refCode, updates);
        }}
        onCompleteWithoutPassportPayLater={async (updates, idDoc) => {
          await uploadVaultDocument(user.uid, 'doc_national_id', idDoc);
          await saveUserProfile(user.uid, updates);
        }}
      />
    );
  }

  const verifiedOrUploadedCount = documents.filter(
    (d) =>
      d.status === 'Verified' ||
      d.status === 'Uploaded' ||
      d.status === 'Under Review',
  ).length;

  const handleSelectAndStartJob = async (job: JobListing) => {
    const newAppId = await submitOneClickApplication(
      user.uid,
      job,
      profile?.fullName || user.displayName || 'Applicant',
    );
    setSelectedAppId(newAppId);
    setActiveSection('dashboard');
  };

  const handlePayStepFee = async (
    app: JobApplication,
    fee: FeeItem,
    paymentRef: string,
  ) => {
    await payStepFeeAndUnlock(user.uid, app, fee, paymentRef);
  };

  const handlePayPassportFee = async () => {
    await payPassportProcessingFee(user.uid);
  };

  const handleCompleteStep = async (
    app: JobApplication,
    stepNumber: number,
    note: string,
  ) => {
    await completeStepAndAdvance(user.uid, app, stepNumber, note);
  };

  const handleSimulateStage = async (
    app: JobApplication,
    stage: ApplicationStage,
    note: string,
  ) => {
    await simulateApplicationStageAdvance(user.uid, app, stage, note);
  };

  const handleSimulateDocReview = async (
    docId: string,
    status: DocumentStatus,
    note: string,
  ) => {
    await simulateDocumentOfficerReview(user.uid, docId, status, note);
  };

  const handleDeleteApplication = async (appId: string) => {
    await deleteApplicationAndLinkedRecords(user.uid, appId, fees, flights);
    if (selectedAppId === appId) {
      setSelectedAppId(null);
    }
  };

  const handleSaveFlight = async (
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
  ) => {
    await saveFlightItinerary(user.uid, flightId, payload);
  };

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    const safeUpdates: Partial<UserProfile> = { ...updates };
    if (profile.passportFeeStatus === 'Paid') {
      safeUpdates.passportFeeStatus = 'Paid';
    }
    await saveUserProfile(user.uid, safeUpdates);
  };

  const handleUploadDocument = async (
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
  ) => {
    await uploadVaultDocument(user.uid, docId, payload);
  };

  const isAdmin =
    (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();

  return (
    <WorkspaceLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      profile={profile}
      isAdmin={isAdmin}
      jobsCount={liveJobs.length}
      voiceCompleted={Boolean(profile?.voiceRecordedAt)}
      activeApplicationsCount={applications.length}
      verifiedDocsCount={verifiedOrUploadedCount}
      totalDocsCount={documents.length || 8}
      onSignOut={signOutUser}
    >
      {activeSection === 'dashboard' && (
        <DashboardView
          uid={user.uid}
          liveJobs={liveJobs}
          profile={profile}
          documents={documents}
          applications={applications}
          fees={fees}
          flights={flights}
          selectedAppId={selectedAppId}
          onSelectAppId={setSelectedAppId}
          onStartJob={handleSelectAndStartJob}
          onPayStepFee={handlePayStepFee}
          onPayPassportFee={handlePayPassportFee}
          onSaveProfileAndCompleteStep1={handleSaveProfile}
          onUploadDoc={handleUploadDocument}
          onCompleteStep={handleCompleteStep}
          onSaveFlightAndCompleteStep5={handleSaveFlight}
          onNavigate={setActiveSection}
        />
      )}

      {activeSection === 'jobs' && (
        <JobsDirectoryView
          liveJobs={liveJobs}
          profile={profile}
          documents={documents}
          applications={applications}
          onSelectAndStartJob={handleSelectAndStartJob}
          onNavigate={setActiveSection}
        />
      )}

      {activeSection === 'submissions' && (
        <SubmissionsView
          uid={user.uid}
          applications={applications}
          documents={documents}
          selectedAppId={selectedAppId}
          onSelectAppId={(id) => {
            setSelectedAppId(id);
          }}
          onSimulateStage={handleSimulateStage}
          onSimulateDocReview={handleSimulateDocReview}
          onDeleteApplication={handleDeleteApplication}
          onNavigate={setActiveSection}
        />
      )}

      {activeSection === 'profile_vault' && (
        <ProfileVaultView
          uid={user.uid}
          profile={profile}
          documents={documents}
          onSaveProfile={handleSaveProfile}
          onPayPassportFee={handlePayPassportFee}
          onUploadDocument={handleUploadDocument}
        />
      )}

      {activeSection === 'language_test' && (
        <LanguageFluencyTestView
          uid={user.uid}
          profile={profile}
          onSaveFluencyResult={(payload) =>
            saveLanguageFluencyResult(user.uid, payload)
          }
        />
      )}

      {activeSection === 'admin' && isAdmin && (
        <AdminDashboardView liveJobs={liveJobs} />
      )}
    </WorkspaceLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalShell />
    </ErrorBoundary>
  );
}
