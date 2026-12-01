import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { closeDatabase, getApp, loginAs } from './helpers/testDb.js';

const app = await getApp();

test.after(async () => {
  await closeDatabase();
});

const auth = (session) => ({ Authorization: `Bearer ${session.accessToken}` });

let admin;
let dentist;
let receptionist;
let dentistId;
let patient;
let consultationId;
let labId;
let labOrderId;
let invoiceId;

test.before(async () => {
  admin = await loginAs('admin', 'Admin@Test123');
  dentist = await loginAs('dr.test');
  receptionist = await loginAs('reception.test');
  const dentists = await request(app).get('/api/users/dentists').set(auth(receptionist));
  assert.equal(dentists.status, 200);
  dentistId = dentists.body.data.find((d) => d.username === 'dr.test').id;
});

test('express registration with direct age, non-blocking duplicate warning & welcome SMS/WhatsApp automation', async () => {
  const first = await request(app)
    .post('/api/patients')
    .set(auth(receptionist))
    .send({
      fullName: 'Karthik Subramanian',
      mobile: '9842201100',
      age: 34,
      gender: 'male',
      chiefComplaint: 'Severe molar pain lower left',
      consultantDoctorId: dentistId,
      defaultVisitType: 'walk_in'
    });
  assert.equal(first.status, 201);
  assert.equal(first.body.data.age, 34);
  assert.equal(first.body.data.consultantDoctorId, dentistId);
  patient = first.body.data;

  // Family member sharing same mobile should succeed when confirmDuplicate: true
  const dupWarn = await request(app)
    .post('/api/patients')
    .set(auth(receptionist))
    .send({
      fullName: 'Meena Karthik',
      mobile: '9842201100',
      age: 31,
      gender: 'female',
      confirmDuplicate: true
    });
  assert.equal(dupWarn.status, 201);

  // Give async trigger a tiny tick to flush DB log
  await new Promise((r) => setTimeout(r, 150));
  const logs = await request(app)
    .get(`/api/reminders/automation/logs?patientId=${patient.id}`)
    .set(auth(receptionist));
  assert.equal(logs.status, 200);
  assert.ok(logs.body.data.some((l) => l.eventType === 'patient_registered' && l.channel === 'whatsapp'));
  assert.ok(logs.body.data.some((l) => l.eventType === 'patient_registered' && l.channel === 'sms'));
});

test('9-block consultation, consultant vs treating dentist, auto follow-up, report PDF & completion messaging', async () => {
  const create = await request(app)
    .post('/api/consultations')
    .set(auth(dentist))
    .send({
      patientId: patient.id,
      consultantDoctorId: dentistId,
      dentistId,
      visitType: 'walk_in',
      chiefComplaint: 'Throbbing pain in 36',
      extraOralExam: 'No facial asymmetry or lymphadenopathy',
      intraOralExam: 'Deep disto-occlusal caries in 36, tender to percussion',
      diagnosis: 'Symptomatic irreversible pulpitis tooth 36',
      treatmentSummary: 'Root canal therapy + Zirconia crown in 2 visits',
      plannedVisits: 2,
      estimatedAmount: 6500,
      followUpInstructions: 'Return in 3 days for obturation',
      followUpDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    });
  assert.equal(create.status, 201);
  consultationId = create.body.data.id;
  assert.equal(create.body.data.consultantDoctorId, dentistId);
  assert.equal(create.body.data.extraOralExam, 'No facial asymmetry or lymphadenopathy');
  assert.equal(Number(create.body.data.estimatedAmount), 6500);

  const complete = await request(app)
    .post(`/api/consultations/${consultationId}/complete`)
    .set(auth(dentist))
    .send({});
  assert.equal(complete.status, 200);
  assert.equal(complete.body.data.status, 'completed');

  // Verify clinical report PDF generation
  const pdf = await request(app)
    .get(`/api/consultations/${consultationId}/report.pdf`)
    .set(auth(dentist));
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers['content-type'], /application\/pdf/);

  // Verify auto follow-up created & overdue automatically flagged as missed
  const fups = await request(app)
    .get(`/api/follow-ups?patientId=${patient.id}`)
    .set(auth(receptionist));
  assert.equal(fups.status, 200);
  assert.ok(fups.body.data.length >= 1);
  assert.equal(fups.body.data[0].status, 'missed');
});

test('lab 4 categories, 6 statuses & automated lab_ready WhatsApp/SMS alert', async () => {
  const labRes = await request(app)
    .post('/api/laboratories')
    .set(auth(dentist))
    .send({ name: 'Erode Precision CBCT & Prosthetics', phone: '9842209999' });
  assert.equal(labRes.status, 201);
  labId = labRes.body.data.id;

  const orderRes = await request(app)
    .post('/api/laboratories/orders')
    .set(auth(dentist))
    .send({
      patientId: patient.id,
      laboratoryId: labId,
      labCategory: 'ct_lab',
      requestingDentistId: dentistId,
      consultationId,
      toothNumber: '36',
      workType: 'Mandibular CBCT + Zirconia Crown',
      charge: 2500,
      status: 'pending'
    });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.body.data.labCategory, 'ct_lab');
  assert.equal(orderRes.body.data.status, 'pending');
  labOrderId = orderRes.body.data.id;

  const recv = await request(app)
    .patch(`/api/laboratories/orders/${labOrderId}`)
    .set(auth(dentist))
    .send({ status: 'received' });
  assert.equal(recv.status, 200);
  assert.equal(recv.body.data.status, 'received');

  await new Promise((r) => setTimeout(r, 150));
  const logs = await request(app)
    .get(`/api/reminders/automation/logs?patientId=${patient.id}&eventType=lab_ready`)
    .set(auth(receptionist));
  assert.equal(logs.status, 200);
  assert.ok(logs.body.data.length >= 1);
});

test('separated GST categories, partial payment remaining balance, SMS/WhatsApp receipt & statement PDF', async () => {
  const invRes = await request(app)
    .post('/api/invoices')
    .set(auth(receptionist))
    .send({
      patientId: patient.id,
      consultationId,
      consultantDoctorId: dentistId,
      treatingDentistId: dentistId,
      finalize: true,
      items: [
        { description: 'Doctor Consultation Fee', chargeCategory: 'consultation', isTaxExempt: true, taxPercent: 0, quantity: 1, unitPrice: 500, discount: 0 },
        { description: 'Root Canal Treatment Tooth 36', chargeCategory: 'treatment', isTaxExempt: false, taxPercent: 18, quantity: 1, unitPrice: 3000, discount: 0 },
        { description: 'Mandibular CBCT & Crown', chargeCategory: 'dental_lab', isTaxExempt: false, taxPercent: 12, labOrderId, quantity: 1, unitPrice: 2000, discount: 0 }
      ]
    });
  assert.equal(invRes.status, 201);
  invoiceId = invRes.body.data.id;
  // Expected: 500 (0% tax) + 3000 (540 tax) + 2000 (240 tax) = 5500 + 780 = 6280.00
  assert.equal(Number(invRes.body.data.taxTotal), 780);
  assert.equal(Number(invRes.body.data.total), 6280);

  const payRes = await request(app)
    .post('/api/payments')
    .set(auth(receptionist))
    .send({
      invoiceId,
      amount: 2000,
      method: 'UPI',
      transactionRef: 'UPI-TEST-123456',
      idempotencyKey: `idem-${Date.now()}`
    });
  assert.equal(payRes.status, 201);

  const after = await request(app).get(`/api/invoices/${invoiceId}`).set(auth(receptionist));
  assert.equal(after.status, 200);
  assert.equal(after.body.data.status, 'partially_paid');
  assert.equal(Number(after.body.data.amountPaid), 2000);
  assert.equal(Number(after.body.data.outstanding), 4280);

  // Verify Pending Amount Statement PDF
  const stmtPdf = await request(app)
    .get(`/api/patients/${patient.id}/outstanding-statement.pdf`)
    .set(auth(receptionist));
  assert.equal(stmtPdf.status, 200);
  assert.match(stmtPdf.headers['content-type'], /application\/pdf/);

  // Verify Doctor Management summary endpoint & Clinic GSTIN/Automation config persistence
  const docSum = await request(app).get('/api/doctors/summary').set(auth(admin));
  assert.equal(docSum.status, 200);
  assert.ok(docSum.body.data.doctors.some((d) => d.id === dentistId));

  const patchClinic = await request(app)
    .patch('/api/clinic')
    .set(auth(admin))
    .send({
      gstin: '33AAACZ9999F1Z2',
      consultationTaxExempt: true,
      automationConfig: { enabled: true, whatsappEnabled: true, smsEnabled: true, provider: 'smart_gateway' }
    });
  assert.equal(patchClinic.status, 200);
  assert.equal(patchClinic.body.data.gstin, '33AAACZ9999F1Z2');

  const sweepRes = await request(app).post('/api/reminders/automation/sweep').set(auth(admin)).send({});
  assert.equal(sweepRes.status, 200);
});
