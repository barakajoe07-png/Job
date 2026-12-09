import type {
  ApplicationStage,
  DocumentType,
  FeeCurrency,
  FeeTemplateItem,
  JobRegion,
  VisaStepItem,
} from '../types/portal';

export const APPLICATION_STAGES: ApplicationStage[] = [
  'Submitted',
  'Document Screening',
  'Employer Shortlisted',
  'Job Offer Signed',
  'Visa & Permit Filing',
  'Flight Scheduled',
  'Arrived & Settled',
];

export const CORE_VAULT_DOCUMENTS: {
  docType: DocumentType;
  title: string;
  description: string;
  requiredForAll: boolean;
}[] = [
  {
    docType: 'International Passport',
    title: 'Valid International Passport',
    description: 'Bio-data page scan; must have at least 12 months remaining validity.',
    requiredForAll: true,
  },
  {
    docType: 'National ID',
    title: 'National Identity Card',
    description: 'Front and back copy of your government-issued National ID card.',
    requiredForAll: true,
  },
  {
    docType: 'Birth Certificate',
    title: 'Official Birth Certificate',
    description: 'Certified birth certificate required for visa & city registration.',
    requiredForAll: true,
  },
  {
    docType: 'Police Clearance',
    title: 'Police Clearance Certificate',
    description: 'Criminal background clearance issued within the last 6 months.',
    requiredForAll: false,
  },
  {
    docType: 'Medical Fitness Report',
    title: 'Medical Fitness Report',
    description: 'Panel medical check-up certificate for work permit issuance.',
    requiredForAll: false,
  },
  {
    docType: 'Trade / Skill Certificate',
    title: 'Trade, Driving, or Skill Certificate',
    description: 'Vocational certificate, trade license, or driver permit.',
    requiredForAll: false,
  },
  {
    docType: 'CV / Resume',
    title: 'Work Resume / CV',
    description: 'Summary of prior work roles and employer references.',
    requiredForAll: false,
  },
  {
    docType: 'Employment Reference',
    title: 'Employer Reference Letter',
    description: 'Signed confirmation of prior work experience.',
    requiredForAll: false,
  },
];

export function buildInitialVisaSteps(country: string): VisaStepItem[] {
  return [
    {
      stepNumber: 1,
      title: 'Unlock & Complete Application Form',
      description: `Pay the case access fee to unlock your guided ${country} Employment Application Form and open your file with our team.`,
      status: 'In Progress',
    },
    {
      stepNumber: 2,
      title: 'Submit & Verify Documents',
      description: `Upload Passport, National ID, Birth Certificate, and supporting credentials for official screening.`,
      status: 'Not Started',
    },
    {
      stepNumber: 3,
      title: 'Employer Filing & Work Permit',
      description: `We submit your file to the ${country} employer, register the vacancy (LMIA/ADEM), and secure your signed contract & entry permit.`,
      status: 'Not Started',
    },
    {
      stepNumber: 4,
      title: 'Embassy Visa & Medical Exam',
      description: `Complete panel medical screening, embassy biometrics, and Type D / Work Visa stamping for ${country}.`,
      status: 'Not Started',
    },
    {
      stepNumber: 5,
      title: `Flight Booking & ${country} Arrival`,
      description: `Confirm your flight ticket, airport transit, local city registration, and biometric residence card.`,
      status: 'Not Started',
    },
  ];
}

export function buildFeeScheduleForJob(
  region: JobRegion,
  _currency: FeeCurrency,
  flightCovered: boolean,
): FeeTemplateItem[] {
  const currency: FeeCurrency = 'KES';

  return [
    {
      stepNumber: 1,
      stepLabel: 'Step 1 · Application Form Access',
      feeLabel: 'Application Form & Case Opening Fee',
      category: 'Application & Dossier',
      amount: region === 'Europe' ? 4200 : 4500,
      currency,
      payer: 'Applicant',
      notes: 'Pay via M-Pesa or Card to unlock the guided application form and assign a case coordinator.',
    },
    {
      stepNumber: 2,
      stepLabel: 'Step 2 · Document Review',
      feeLabel: 'Document Verification & Attestation Fee',
      category: 'Document Attestation',
      amount: region === 'Europe' ? 8000 : 8500,
      currency,
      payer: 'Applicant',
      notes: 'Covers screening, formatting, and notarization prep for Passport, ID & Birth Certificate.',
    },
    {
      stepNumber: 3,
      stepLabel: 'Step 3 · Work Permit Filing',
      feeLabel: 'Employer Submission & Permit Processing Fee',
      category: 'Work Permit / LMIA',
      amount: region === 'Europe' ? 14500 : 15500,
      currency,
      payer: 'Applicant',
      notes: 'Covers agency filing with employer, contract verification, and entry authorization.',
    },
    {
      stepNumber: 4,
      stepLabel: 'Step 4 · Embassy Visa & Medical',
      feeLabel: 'Embassy Visa, Biometrics & Medical Fee',
      category: 'Embassy Visa & Biometrics',
      amount: region === 'Europe' ? 22500 : 24000,
      currency,
      payer: 'Applicant',
      notes: 'Includes visa booking assistance, biometrics scheduling, and medical clearance filing.',
    },
    {
      stepNumber: 5,
      stepLabel: 'Step 5 · Flight & Arrival',
      feeLabel: flightCovered
        ? 'Arrival Reception & Residence Card Setup (Airfare Paid by Employer)'
        : 'Relocation Flight Ticket & Arrival Setup',
      category: 'Flight & Relocation',
      amount: flightCovered ? 11000 : region === 'Europe' ? 72000 : 78000,
      currency,
      payer: 'Applicant',
      notes: flightCovered
        ? 'Your flight ticket is employer-covered; this covers airport pickup, city filing & residence permit.'
        : 'Covers economy airfare booking, transit support, and local residence registration.',
    },
  ];
}
