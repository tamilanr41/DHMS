/**
 * Section 12 Terminology Simplification Map
 * Maps technical clinical terminology to plain everyday language for receptionists
 * and general screens, while keeping clinical terminology on dentist records & printed documents.
 */

export const RECEPTION_LABELS = {
  patientDemographics: { simple: 'Patient Details', clinical: 'Patient Demographics', ta: 'நோயாளி விவரம்' },
  medicalHistory: { simple: 'Previous History', clinical: 'Medical History', ta: 'முந்தைய மருத்துவ தகவல்' },
  clinicalExamination: { simple: 'Doctor Checkup', clinical: 'Clinical Examination', ta: 'மருத்துவர் பரிசோதனை' },
  extraOralExam: { simple: 'Outside Mouth Check', clinical: 'Extra Oral Examination', ta: 'வாய் வெளிப்பகுதி பரிசோதனை' },
  intraOralExam: { simple: 'Inside Mouth Check', clinical: 'Intra Oral Examination', ta: 'வாய் உட்பகுதி பரிசோதனை' },
  diagnosis: { simple: "Doctor's Finding", clinical: 'Diagnosis', ta: 'மருத்துவர் கண்டறிதல்' },
  treatmentPlan: { simple: 'Treatment Details', clinical: 'Treatment Plan', ta: 'சிகிச்சை விவரம்' },
  prescription: { simple: 'Medicines', clinical: 'Prescription', ta: 'மருந்து சீட்டு' },
  consultation: { simple: 'Doctor Visit', clinical: 'Consultation', ta: 'மருத்துவர் சந்திப்பு' },
  laboratoryRequest: { simple: 'Lab Work', clinical: 'Laboratory Request', ta: 'லேப் வேலை' },
  outstandingBalance: { simple: 'Pending Amount', clinical: 'Outstanding Balance', ta: 'நிலுவைத் தொகை' },
  transactionHistory: { simple: 'Payment History', clinical: 'Transaction History', ta: 'கட்டண விவரம்' },
  followUp: { simple: 'Next Visit', clinical: 'Follow-up', ta: 'அடுத்த வருகை' },
  clinicalRecord: { simple: "Doctor's Record", clinical: 'Clinical Record', ta: 'மருத்துவப் பதிவு' }
};

/**
 * Returns simple label for receptionists (and optionally non-clinical contexts),
 * or exact clinical term for dentists/clinical docs.
 */
export function usePlainLabel(role, clinicSettings = {}) {
  const useSimple = role === 'receptionist' || clinicSettings?.automationConfig?.simpleReceptionLabels !== false && role !== 'dentist';
  const showTamil = Boolean(clinicSettings?.automationConfig?.tamilReceptionLabels);

  return (key) => {
    const entry = RECEPTION_LABELS[key];
    if (!entry) return key;
    const base = useSimple ? entry.simple : entry.clinical;
    return showTamil && entry.ta ? `${base} (${entry.ta})` : base;
  };
}
