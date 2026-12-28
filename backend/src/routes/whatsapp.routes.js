import express from 'express';
import { query } from '../database/db.js';
import { requireClinicAuth } from '../middleware/auth.js';
import { badRequest } from '../utils/errors.js';
import { WHATSAPP_TEMPLATES, sendWhatsAppMessage } from '../services/whatsapp.service.js';
import { logAudit } from '../services/audit.service.js';

const router = express.Router();

router.use(requireClinicAuth);

router.get('/status', (req, res) => {
  const configured = Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
  res.json({
    ok: true,
    mode: configured ? 'meta_cloud_api' : 'wa_me_link',
    configured,
    templates: Object.values(WHATSAPP_TEMPLATES).map((t) => ({ key: t.key, label: t.label })),
  });
});

router.get('/logs', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT * FROM whatsapp_logs WHERE clinic_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [req.clinicId]
    );
    res.json({ ok: true, data: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/send', async (req, res, next) => {
  try {
    const { recipientName = '', recipientPhone, templateType = 'custom', variables = {}, customMessage = '' } = req.body || {};
    if (!recipientPhone) throw badRequest('recipientPhone is required');

    const clinicRes = await query('SELECT name FROM clinics WHERE id = $1', [req.clinicId]);
    const clinicName = clinicRes.rows[0]?.name || 'ZhanX DentalCare';

    const tpl = WHATSAPP_TEMPLATES[templateType];
    const message = customMessage?.trim()
      ? customMessage.trim()
      : tpl
      ? tpl.build({ ...variables, clinicName })
      : '';

    if (!message) throw badRequest('Message text is required');

    const log = await sendWhatsAppMessage({
      clinicId: req.clinicId,
      recipientName,
      recipientPhone,
      templateType,
      message,
      createdBy: req.user.name,
    });

    await logAudit({
      scope: 'clinic',
      clinicId: req.clinicId,
      actorId: req.user.id,
      actorName: req.user.name,
      module: 'WhatsApp',
      action: `WhatsApp ${log.status}: ${templateType} to ${recipientName || recipientPhone}`,
    });

    res.status(201).json({ ok: true, data: log });
  } catch (err) {
    next(err);
  }
});

export default router;
