import type {
  EligibilityResult,
  JobListing,
  UserProfile,
  VaultDocument,
} from '../types/portal';

function hasFuturePassportValidity(expiryStr?: string): boolean {
  if (!expiryStr) return false;
  const parsed = Date.parse(expiryStr);
  if (Number.isNaN(parsed)) return false;
  const sixMonthsMs = 1000 * 60 * 60 * 24 * 180;
  return parsed - Date.now() > sixMonthsMs;
}

export function evaluateEligibility(
  job: JobListing,
  profile: UserProfile | null,
  documents: VaultDocument[],
): EligibilityResult {
  const passedChecks: string[] = [];
  const missingChecks: string[] = [];
  const warningChecks: string[] = [];

  if (!profile) {
    return {
      eligibleNow: false,
      scorePercent: 0,
      passedChecks: [],
      missingChecks: ['Complete your Applicant Profile & Relocation Form'],
      warningChecks: [],
    };
  }

  // 1. Relocation Form completion
  if (profile.relocationFormCompleted) {
    passedChecks.push('Relocation Application Dossier completed');
  } else {
    missingChecks.push('Complete Relocation Application Form in Profile & Vault');
  }

  // 2. Passport number & 6+ months validity
  if (profile.passportNumber && hasFuturePassportValidity(profile.passportExpiry)) {
    passedChecks.push('Valid Passport number & 6+ months expiry');
  } else if (profile.passportNumber) {
    warningChecks.push('Passport expiry should be at least 6 months ahead');
  } else {
    missingChecks.push('Add Passport number & expiry in Profile');
  }

  // 3. Experience check
  if (profile.experienceYears >= job.minExperienceYears) {
    passedChecks.push(
      job.minExperienceYears === 0
        ? 'Entry-level friendly (0+ yrs required)'
        : `${profile.experienceYears} yrs experience meets ${job.minExperienceYears}+ yrs minimum`,
    );
  } else {
    missingChecks.push(
      `Requires ${job.minExperienceYears}+ years experience (profile shows ${profile.experienceYears})`,
    );
  }

  // 4. Required documents check
  for (const reqDocType of job.requiredDocs) {
    const match = documents.find((d) => d.docType === reqDocType);
    if (match && (match.status === 'Verified' || match.status === 'Uploaded' || match.status === 'Under Review')) {
      passedChecks.push(`${reqDocType} (${match.status})`);
    } else if (match && match.status === 'Action Required') {
      missingChecks.push(`${reqDocType} needs re-upload (Action Required)`);
    } else {
      missingChecks.push(`Upload ${reqDocType} in Document Vault`);
    }
  }

  const totalChecks = passedChecks.length + missingChecks.length + warningChecks.length;
  const scorePercent = totalChecks > 0
    ? Math.round(((passedChecks.length + warningChecks.length * 0.5) / totalChecks) * 100)
    : 0;

  return {
    eligibleNow: missingChecks.length === 0,
    scorePercent,
    passedChecks,
    missingChecks,
    warningChecks,
  };
}
