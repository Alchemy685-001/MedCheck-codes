export type ExpiryStatus =
  | 'valid'
  | 'expired'
  | 'expiring_soon'
  | 'not_visible'
  | 'unreadable';

export type PhotoQuality = 'clear' | 'partial' | 'poor';

export type RedFlagSeverity = 'none' | 'low' | 'moderate' | 'high';

export interface MedCheckResult {
  product: {
    name: string;
    activeIngredients: string;
    strength: string;
    dosageForm: string;
    manufacturer: string;
    summary: string;
  };
  details: {
    batchNumber: string;
    expiryDate: string;
    expiryStatus: ExpiryStatus;
    registrationNumber: string;
    packSize: string;
    storageInstructions: string;
    languageOrRegion: string;
  };
  photoCheck: {
    quality: PhotoQuality;
    summary: string;
    readableElements: string[];
    missingOrUnreadable: string[];
    lightingNotes: string;
  };
  redFlags: {
    severity: RedFlagSeverity;
    summary: string;
    items: Array<{
      title: string;
      detail: string;
    }>;
  };
  nextStep: {
    actionHeadline: string;
    guidance: string;
    pharmacistQuestions: string[];
  };
}

export interface MedCheckApiResponse {
  result?: MedCheckResult;
  checkedAt?: string;
  error?: string;
}
