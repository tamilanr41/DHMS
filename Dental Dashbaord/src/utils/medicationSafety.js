/**
 * DHMS-aligned Medication Safety & Quick Rx Templates Engine
 * Runs live allergy cross-reactivity & drug-drug interaction checks inside the Rx pad.
 */

export const DENTAL_MEDICINES_CATALOG = [
  // Antibiotics
  'Tab. Amoxicillin 500mg',
  'Tab. Amoxicillin 250mg',
  'Tab. Augmentin 625mg (Amox + Clav)',
  'Tab. Metronidazole 400mg',
  'Tab. Ornidazole 500mg',
  'Tab. Azithromycin 500mg',
  'Tab. Clindamycin 300mg',
  'Tab. Cefixime 200mg',
  'Tab. Doxycycline 100mg',
  'Tab. Ciprofloxacin 500mg',
  'Syr. Amoxicillin 125mg/5ml',
  // Painkillers / Anti-inflammatory
  'Tab. Zerodol-SP (Aceclofenac + Paracetamol + Serratiopeptidase)',
  'Tab. Zerodol-P (Aceclofenac + Paracetamol)',
  'Tab. Ibuprofen 400mg + Paracetamol 325mg',
  'Tab. Ketorol-DT 10mg (Ketorolac)',
  'Tab. Dolo 650mg (Paracetamol)',
  'Tab. Paracetamol 500mg',
  'Tab. Diclofenac 50mg',
  'Tab. Naproxen 500mg',
  'Tab. Etoricoxib 90mg',
  'Tab. Tramadol 50mg',
  'Syr. Paracetamol (Calpol) 250mg/5ml',
  // Gastroprotection / Antacids
  'Cap. Pantoprazole 40mg',
  'Cap. Pantoprazole + Domperidone (Pan-D)',
  'Cap. Omeprazole 20mg',
  'Tab. Ranitidine 150mg',
  // Mouthwashes / Topical / Dental Care
  'Chlorhexidine Mouthwash 0.2%',
  'Betadine Gargle 2% (Povidone Iodine)',
  'Hexigel (Chlorhexidine Oral Gel)',
  'Mucopain Gel (Benzocaine)',
  'Kenacort Oral Paste (Triamcinolone)',
  'Desensitizing Toothpaste (Potassium Nitrate)',
  // Vitamins / Supplements / Steroids
  'Tab. Becosules (B-Complex + Vit C)',
  'Tab. Vitamin C 500mg',
  'Tab. Dexamethasone 0.5mg',
  'Tab. Prednisolone 10mg',
];

export const DOSAGE_OPTIONS = ['1 tab', '½ tab', '2 tabs', '1 cap', '5 ml', '10 ml', 'Pea size', 'Thin layer', '1 drop'];
export const FREQUENCY_OPTIONS = [
  '1-0-1 (After food)',
  '1-1-1 (After food)',
  '1-0-0 (Before food)',
  '1-0-0 (After food)',
  '0-0-1 (After food)',
  'SOS (When pain)',
  'Twice daily rinse',
  'Twice daily apply',
  'Brush twice daily',
];
export const DURATION_OPTIONS = ['1 day', '2 days', '3 days', '5 days', '7 days', '10 days', '14 days', '30 days'];

export const QUICK_RX_TEMPLATES = [
  {
    key: 'rct',
    label: 'RCT Protocol',
    medicines: [
      { name: 'Tab. Amoxicillin 500mg', dosage: '1 tab', frequency: '1-1-1 (After food)', duration: '5 days' },
      { name: 'Tab. Zerodol-SP (Aceclofenac + Paracetamol)', dosage: '1 tab', frequency: '1-0-1 (After food)', duration: '3 days' },
      { name: 'Cap. Pantoprazole 40mg', dosage: '1 cap', frequency: '1-0-0 (Before food)', duration: '5 days' },
    ],
  },
  {
    key: 'extraction',
    label: 'Extraction Care',
    medicines: [
      { name: 'Tab. Augmentin 625mg', dosage: '1 tab', frequency: '1-0-1 (After food)', duration: '5 days' },
      { name: 'Tab. Ibuprofen 400mg + Paracetamol 325mg', dosage: '1 tab', frequency: '1-0-1 (After food)', duration: '3 days' },
      { name: 'Cap. Omeprazole 20mg', dosage: '1 cap', frequency: '1-0-0 (Before food)', duration: '5 days' },
      { name: 'Chlorhexidine Mouthwash 0.2%', dosage: '10 ml', frequency: 'Twice daily rinse (from Day 2)', duration: '7 days' },
    ],
  },
  {
    key: 'gum_infection',
    label: 'Gum Infection',
    medicines: [
      { name: 'Tab. Metronidazole 400mg', dosage: '1 tab', frequency: '1-1-1 (After food)', duration: '5 days' },
      { name: 'Tab. Amoxicillin 500mg', dosage: '1 tab', frequency: '1-1-1 (After food)', duration: '5 days' },
      { name: 'Chlorhexidine Mouthwash 0.2%', dosage: '10 ml', frequency: 'Twice daily rinse', duration: '7 days' },
    ],
  },
  {
    key: 'pediatric',
    label: 'Pediatric Pain',
    medicines: [
      { name: 'Syr. Paracetamol (Calpol) 250mg/5ml', dosage: '5 ml', frequency: '1-0-1 (After food)', duration: '3 days' },
      { name: 'Syr. Amoxicillin 125mg/5ml', dosage: '5 ml', frequency: '1-0-1 (After food)', duration: '5 days' },
    ],
  },
  {
    key: 'scaling',
    label: 'Scaling Post-Care',
    medicines: [
      { name: 'Chlorhexidine Mouthwash 0.2%', dosage: '10 ml', frequency: 'Twice daily rinse', duration: '10 days' },
      { name: 'Desensitizing Toothpaste (Potassium Nitrate)', dosage: 'Pea size', frequency: 'Brush twice daily', duration: '30 days' },
    ],
  },
];

const TAG_KEYWORDS = [
  ['penicillin', ['penicillin', 'amoxicillin', 'ampicillin', 'augmentin', 'cloxacillin', 'co-amoxiclav']],
  ['cephalosporin', ['cephalexin', 'cefixime', 'cefuroxime', 'ceftriaxone', 'cefadroxil']],
  ['macrolide', ['azithromycin', 'erythromycin', 'clarithromycin']],
  ['tetracycline', ['tetracycline', 'doxycycline', 'minocycline']],
  ['nitroimidazole', ['metronidazole', 'ornidazole', 'tinidazole']],
  ['nsaid', ['ibuprofen', 'diclofenac', 'aceclofenac', 'zerodol', 'naproxen', 'ketorolac', 'mefenamic', 'nimesulide', 'etoricoxib', 'aspirin']],
  ['paracetamol', ['paracetamol', 'acetaminophen', 'dolo', 'crocin', 'calpol']],
  ['anticoagulant', ['warfarin', 'heparin', 'clopidogrel', 'rivaroxaban', 'apixaban', 'enoxaparin']],
  ['antacid', ['antacid', 'omeprazole', 'pantoprazole', 'ranitidine', 'esomeprazole', 'aluminium', 'magnesium']],
  ['steroid', ['prednisolone', 'dexamethasone', 'betamethasone', 'methylprednisolone']],
];

function tagsForName(name) {
  const lower = String(name || '').toLowerCase();
  const tags = new Set();
  for (const [tag, keys] of TAG_KEYWORDS) {
    if (keys.some((k) => lower.includes(k))) tags.add(tag);
  }
  return tags;
}

/**
 * Checks live allergy conflicts & drug-drug interactions.
 * Returns array of { severity: 'major'|'moderate', title, detail }.
 */
export function checkMedicationSafety(medicines = [], patientAllergies = '') {
  const flags = [];
  const validMeds = medicines.filter((m) => String(m?.name || '').trim().length > 1);
  if (!validMeds.length) return flags;

  const allergyLower = String(patientAllergies || '').toLowerCase();
  const hasAllergy =
    allergyLower && !['none', 'nil', 'no', 'nka', '—'].includes(allergyLower.trim());

  const medTags = validMeds.map((m) => ({
    name: m.name,
    tags: tagsForName(m.name),
  }));

  // 1. Allergy checks
  if (hasAllergy) {
    medTags.forEach(({ name, tags }) => {
      for (const tag of tags) {
        if (allergyLower.includes(tag) || (tag === 'penicillin' && allergyLower.includes('amox'))) {
          flags.push({
            severity: 'major',
            title: `Allergy Alert: ${name}`,
            detail: `Patient record lists allergy "${patientAllergies}". Avoid ${tag} class medication.`,
          });
        }
      }
    });
  }

  // 2. Duplicate NSAID check
  const nsaidMeds = medTags.filter((m) => m.tags.has('nsaid'));
  if (nsaidMeds.length >= 2) {
    flags.push({
      severity: 'major',
      title: 'Duplicate NSAID Interaction',
      detail: `Multiple NSAIDs selected (${nsaidMeds.map((m) => m.name).join(' + ')}). High GI bleeding & renal risk.`,
    });
  }

  // 3. NSAID + Anticoagulant check
  const hasAnticoag = medTags.some((m) => m.tags.has('anticoagulant'));
  if (nsaidMeds.length >= 1 && hasAnticoag) {
    flags.push({
      severity: 'major',
      title: 'Severe Bleeding Risk (NSAID + Anticoagulant)',
      detail: 'Avoid combining NSAIDs with anticoagulants/antiplatelets. Consider Paracetamol instead.',
    });
  }

  // 4. NSAID + Steroid check
  const hasSteroid = medTags.some((m) => m.tags.has('steroid'));
  if (nsaidMeds.length >= 1 && hasSteroid) {
    flags.push({
      severity: 'moderate',
      title: 'GI Ulcer Risk (NSAID + Steroid)',
      detail: 'Consider gastroprotection (Pantoprazole/Omeprazole) if co-prescribed.',
    });
  }

  // 5. Tetracycline + Antacid check
  const hasTetra = medTags.some((m) => m.tags.has('tetracycline'));
  const hasAntacid = medTags.some((m) => m.tags.has('antacid'));
  if (hasTetra && hasAntacid) {
    flags.push({
      severity: 'moderate',
      title: 'Reduced Absorption (Tetracycline + Antacid)',
      detail: 'Space doses by at least 2 hours to maintain antibiotic absorption.',
    });
  }

  // 6. Metronidazole caution
  const metro = medTags.find((m) => m.tags.has('nitroimidazole'));
  if (metro) {
    flags.push({
      severity: 'moderate',
      title: `Alcohol Warning (${metro.name})`,
      detail: 'Advise patient to strictly avoid alcohol during treatment and 48h after completing course.',
    });
  }

  return flags;
}
