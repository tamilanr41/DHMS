import { addDays, REFERENCE_TODAY } from '../utils/dateUtils';

export function generateNextClinicId(clinics) {
  const maxNum = clinics.reduce((max, c) => {
    const match = String(c.id).match(/CLN-(\d+)/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 1000);
  return `CLN-${maxNum + 1}`;
}

export function computeOverallDocStatus(documents = []) {
  if (documents.length === 0) return 'Pending';
  if (documents.some((d) => d.status === 'Rejected')) return 'Rejected';
  if (documents.every((d) => d.status === 'Verified')) return 'Verified';
  return 'Pending';
}

export function buildApprovedClinicRecord(request, clinics, trialDays = 30) {
  const newClinicId = generateNextClinicId(clinics);
  const startDate = REFERENCE_TODAY;
  const expiryDate = addDays(startDate, trialDays);

  const clinic = {
    id: newClinicId,
    name: request.clinicName,
    ownerName: request.doctorName,
    contact: request.contact,
    email: request.email,
    location: request.city,
    city: request.city,
    address: request.address,
    regNumber: request.regNumber,
    type: request.clinicType,
    branches: request.branches || 1,
    registrationDate: startDate,
    subscriptionPlanId: 'PLAN-TRIAL',
    subscriptionPlanName: 'Free Trial',
    subscriptionStartDate: startDate,
    subscriptionExpiryDate: expiryDate,
    status: 'Free Trial',
    doctorsCount: 1,
    membersCount: 3,
    doctors: [
      {
        id: `DR-${Date.now().toString().slice(-4)}`,
        name: request.doctorInfo?.name || request.doctorName,
        specialization: request.doctorInfo?.specialization || 'General Dentistry',
        regNo: request.doctorInfo?.regNumber || 'DCI-PENDING',
        status: 'Active',
      },
    ],
    documents: request.documents.map((d) => ({ ...d, status: 'Verified' })),
    activityHistory: [
      {
        date: `${startDate} 12:00`,
        action: `Clinic approved (${newClinicId}) and 1-Month Free Trial activated`,
        actor: 'Super Admin',
      },
    ],
  };

  const subscription = {
    id: `SUB-${5000 + clinics.length + 1}`,
    clinicId: newClinicId,
    clinicName: request.clinicName,
    planId: 'PLAN-TRIAL',
    planName: 'Free Trial',
    billingAmount: 0,
    startDate,
    expiryDate,
    paymentStatus: 'Free',
    status: 'Free Trial',
  };

  return { clinic, subscription, newClinicId, startDate, expiryDate };
}
