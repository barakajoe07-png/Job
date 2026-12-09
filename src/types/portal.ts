import { Timestamp } from 'firebase/firestore';

export type TargetRegion = 'Canada' | 'Europe' | 'Gulf' | 'All';
export type JobRegion = 'Canada' | 'Europe' | 'Gulf';

export type JobSector =
  | 'Hospitality & Hotel'
  | 'Supermarket & Retail'
  | 'Construction & Skilled Trades'
  | 'Caregiving & Support'
  | 'Factory & Food Processing'
  | 'Agriculture & Farming'
  | 'Logistics & Transport';

export type DocumentType =
  | 'International Passport'
  | 'National ID'
  | 'Birth Certificate'
  | 'Police Clearance'
  | 'Medical Fitness Report'
  | 'Trade / Skill Certificate'
  | 'CV / Resume'
  | 'Employment Reference';

export type DocumentStatus =
  | 'Missing'
  | 'Uploaded'
  | 'Under Review'
  | 'Verified'
  | 'Action Required';

export type ApplicationStage =
  | 'Submitted'
  | 'Document Screening'
  | 'Employer Shortlisted'
  | 'Job Offer Signed'
  | 'Visa & Permit Filing'
  | 'Flight Scheduled'
  | 'Arrived & Settled';

export type VisaStepStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Action Required'
  | 'Completed';

export type FeeCategory =
  | 'Application & Dossier'
  | 'Document Attestation'
  | 'Medical Examination'
  | 'Work Permit / LMIA'
  | 'Embassy Visa & Biometrics'
  | 'Flight & Relocation'
  | 'Settlement & Permit';

export type FeeCurrency = 'USD' | 'CAD' | 'EUR' | 'KES';
export type FeePayer = 'Applicant' | 'Employer Covered';
export type FeeStatus = 'Pending' | 'Paid' | 'Waived';

export type FlightStatus =
  | 'Not Scheduled'
  | 'Reserved'
  | 'Ticket Issued'
  | 'Checked In'
  | 'Completed';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  nationality: string;
  targetRegion: TargetRegion;
  primarySector: string;
  experienceYears: number;
  phone?: string;
  passportNumber?: string;
  passportExpiry?: string;
  nationalIdNumber?: string;
  educationLevel?: string;
  languages?: string;
  skillsSummary?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  relocationFormCompleted: boolean;
  onboardingCompleted?: boolean;
  hasPassport?: boolean;
  passportFeeStatus?: 'Not Needed' | 'Pending' | 'Paid';
  passportFeeAmount?: number;
  passportFeeRef?: string;
  passportFeePaidDate?: string;
  fluencyLanguage?: string;
  fluencyScore?: number;
  fluencyLevel?: string;
  voiceAudioDurationSec?: number;
  voiceAudioSizeLabel?: string;
  voiceStatementSummary?: string;
  voiceRecordedAt?: string;
  voiceReviewStatus?: 'Not Submitted' | 'Submitted' | 'Approved' | 'Retake Requested';
  photoUrl?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface VaultDocument {
  id: string;
  ownerId: string;
  docType: DocumentType;
  title: string;
  status: DocumentStatus;
  referenceNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  fileName?: string;
  fileSizeLabel?: string;
  backFileName?: string;
  backFileSizeLabel?: string;
  imageDimensions?: string;
  imageFingerprint?: string;
  officerNote?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface VisaStepItem {
  stepNumber: number;
  title: string;
  description: string;
  status: VisaStepStatus;
  completedDate?: string;
  officerNote?: string;
}

export interface ActivityLogItem {
  id: string;
  timestampIso: string;
  actor: 'Applicant' | 'Employer' | 'Visa Officer' | 'System';
  title: string;
  detail: string;
}

export interface JobApplication {
  id: string;
  ownerId: string;
  jobId: string;
  jobTitle: string;
  employer: string;
  country: string;
  city: string;
  sector: string;
  salaryLabel: string;
  sponsorshipType?: string;
  caseNumber: string;
  stage: ApplicationStage;
  progressPercent: number;
  nextActionLabel?: string;
  officerSummary?: string;
  visaSteps: VisaStepItem[];
  activityLog: ActivityLogItem[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FeeItem {
  id: string;
  ownerId: string;
  applicationId: string;
  stepNumber: number;
  stepLabel: string;
  feeLabel: string;
  category: FeeCategory;
  amount: number;
  currency: FeeCurrency;
  payer: FeePayer;
  status: FeeStatus;
  paymentReference?: string;
  paidDate?: string;
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FlightBooking {
  id: string;
  ownerId: string;
  applicationId: string;
  airline: string;
  flightNumber: string;
  originAirport: string;
  destinationAirport: string;
  departureDate: string;
  arrivalDate: string;
  bookingRef: string;
  status: FlightStatus;
  baggageAllowance?: string;
  transitCity?: string;
  terminalNotes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FeeTemplateItem {
  stepNumber: number;
  stepLabel: string;
  feeLabel: string;
  category: FeeCategory;
  amount: number;
  currency: FeeCurrency;
  payer: FeePayer;
  notes: string;
}

export interface JobListing {
  id: string;
  title: string;
  employer: string;
  region: JobRegion;
  country: string;
  city: string;
  sector: JobSector;
  salaryMin: number;
  salaryMax: number;
  currency: FeeCurrency;
  salaryLabel: string;
  sponsorshipType: string;
  processingWindow: string;
  minExperienceYears: number;
  languageRequirement: string;
  housingIncluded: boolean;
  flightCovered: boolean;
  requiredDocs: DocumentType[];
  dutiesSummary: string;
  openingsCount: number;
  status?: 'Active' | 'Hidden';
}

export interface EligibilityResult {
  eligibleNow: boolean;
  scorePercent: number;
  passedChecks: string[];
  missingChecks: string[];
  warningChecks: string[];
}
