import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import { connectDB, disconnectDB } from '../config/db';
import { User } from '../models/User';
import { Service } from '../models/Service';
import { District } from '../models/District';
import { ENV } from '../config/env';
import { resetVoiceRateLimiter } from '../routes/voiceRoutes';

describe('Bilingual Tamil & English Voice Assistant Suite', () => {
  let weaverToken: string;
  let workerToken: string;

  let weaverUser: any;
  let coimbatoreMaster: any;

  let borderService: any;
  let selfService: any;
  let turningService: any;
  let standService: any;

  const signToken = (user: any) =>
    jwt.sign({ userId: user._id, role: user.role, email: user.email }, ENV.JWT_SECRET, {
      expiresIn: '1h'
    });

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await connectDB();
    resetVoiceRateLimiter();

    const ts = Date.now();

    weaverUser = await User.create({
      name: 'Voice Weaver',
      email: `voice.weaver.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'WEAVER',
      status: 'ACTIVE',
      phone: '9000000101'
    });

    coimbatoreMaster = await User.create({
      name: 'Coimbatore Master',
      email: `voice.master.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE',
      phone: '9000000102',
      serviceCategories: ['BORDER', 'TURNING', 'SELF'],
      isAvailable: true,
      location: {
        address: '12 Peelamedu',
        city: 'Coimbatore',
        district: 'Coimbatore',
        pincode: '641004',
        state: 'Tamil Nadu',
        lat: 11.0168,
        lng: 76.9558
      }
    });

    weaverToken = signToken(weaverUser);
    workerToken = signToken(coimbatoreMaster);

    // Seed active & inactive districts
    await District.deleteMany({});
    await District.create([
      { name: { en: 'Coimbatore', ta: 'கோயம்புத்தூர்' }, code: `TN-CO-${ts}`, active: true, displayOrder: 1 },
      { name: { en: 'Salem', ta: 'சேலம்' }, code: `TN-SA-${ts}`, active: true, displayOrder: 2 },
      { name: { en: 'Erode', ta: 'ஈரோடு' }, code: `TN-ER-${ts}`, active: true, displayOrder: 3 },
      { name: { en: 'Madurai', ta: 'மதுரை' }, code: `TN-MD-${ts}`, active: false, displayOrder: 4 }
    ]);

    borderService = await Service.create({
      name: { en: 'Border Service', ta: 'பார்டர் சேவை' },
      code: `V_BORDER_${ts}`,
      category: 'BORDER',
      description: { en: 'Border', ta: 'பார்டர்' },
      active: true,
      options: [
        {
          optionKey: 'ONE_SIDE_BORDER',
          name: { en: 'One Side Border', ta: 'ஒற்றை பக்க பார்டர்' },
          pricingModel: 'PER_MONAI',
          unit: 'Monai',
          rate: 6,
          active: true
        },
        {
          optionKey: 'DOUBLE_SIDE_BORDER',
          name: { en: 'Double Side Border', ta: 'இரட்டை பக்க பார்டர்' },
          pricingModel: 'PER_MONAI',
          unit: 'Monai',
          rate: 6,
          active: true
        }
      ]
    });

    selfService = await Service.create({
      name: { en: 'Self', ta: 'செல்ப்' },
      code: `V_SELF_${ts}`,
      category: 'SELF',
      description: { en: 'Self', ta: 'செல்ப்' },
      active: true,
      options: [
        {
          optionKey: '120_KAMBI_SET',
          name: { en: '120 Kambi Set', ta: '120 கம்பி செட்' },
          pricingModel: 'PER_SET',
          unit: 'Set',
          rate: 150,
          active: true
        },
        {
          optionKey: '240_KAMBI_SET',
          name: { en: '240 Kambi Set', ta: '240 கம்பி செட்' },
          pricingModel: 'PER_SET',
          unit: 'Set',
          rate: 180,
          active: true
        }
      ]
    });

    turningService = await Service.create({
      name: { en: 'Turning Service', ta: 'டர்னிங் சேவை' },
      code: `V_TURNING_${ts}`,
      category: 'TURNING',
      description: { en: 'Turning', ta: 'டர்னிங்' },
      active: true,
      options: [
        {
          optionKey: 'ONE_SIDE_TURNING',
          name: { en: 'One Side Turning', ta: 'ஒற்றை பக்க டர்னிங்' },
          pricingModel: 'PER_INCH',
          unit: 'Inches',
          rate: 100,
          active: true
        },
        {
          optionKey: 'DOUBLE_SIDE_TURNING',
          name: { en: 'Double Side Turning', ta: 'இரட்டை பக்க டர்னிங்' },
          pricingModel: 'PER_INCH',
          unit: 'Inches',
          rate: 100,
          active: true
        }
      ]
    });

    standService = await Service.create({
      name: { en: 'Stand Fitting', ta: 'ஸ்டாண்ட் பொருத்துதல்' },
      code: `V_STAND_${ts}`,
      category: 'STAND',
      description: { en: 'Stand', ta: 'ஸ்டாண்ட்' },
      active: true,
      options: [
        {
          optionKey: 'FULL_STAND_FITTING',
          name: { en: 'Full Stand Mounting & Fitting', ta: 'முழு ஸ்டாண்ட் பொருத்துதல்' },
          pricingModel: 'FIXED_AMOUNT',
          unit: 'Loom',
          rate: 1500,
          active: true
        }
      ]
    });
  });

  afterAll(async () => {
    await disconnectDB();
  });

  describe('1. Tamil, English, Tanglish & Mixed Speech Extraction', () => {
    it('extracts pure Tamil voice request accurately', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'எனக்கு பார்டர் வேலை வேண்டும். டபுள் சைடு பார்டர். 500 மோனை. கோயம்புத்தூர் மாவட்டம்.'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('READY_TO_CONFIRM');
      expect(res.body.data.detectedLanguage).toBe('ta');
      expect(res.body.data.extracted).toMatchObject({
        serviceCategory: 'BORDER',
        optionKey: 'DOUBLE_SIDE_BORDER',
        inputValue: 500,
        unit: 'MONAI',
        district: 'Coimbatore'
      });
    });

    it('extracts pure English voice request accurately', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'I need border work. Double side border, 500 Monai, in Coimbatore district.'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('READY_TO_CONFIRM');
      expect(res.body.data.detectedLanguage).toBe('en');
      expect(res.body.data.extracted).toMatchObject({
        serviceCategory: 'BORDER',
        optionKey: 'DOUBLE_SIDE_BORDER',
        inputValue: 500,
        unit: 'MONAI',
        district: 'Coimbatore'
      });
    });

    it('extracts Tanglish (code-mixed) voice request accurately', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'Enakku border work venum. Double side border, 500 Monai. Coimbatore district.'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('READY_TO_CONFIRM');
      expect(res.body.data.detectedLanguage).toBe('tanglish');
      expect(res.body.data.extracted).toMatchObject({
        serviceCategory: 'BORDER',
        optionKey: 'DOUBLE_SIDE_BORDER',
        inputValue: 500,
        unit: 'MONAI',
        district: 'Coimbatore'
      });
    });

    it('extracts Tamil speech with English tech terms & Kovai colloquial alias', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'எனக்கு Double Side Border வேலை வேண்டும், ஐநூறு Monai, கோவை'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('READY_TO_CONFIRM');
      expect(res.body.data.detectedLanguage).toBe('tanglish');
      expect(res.body.data.extracted).toMatchObject({
        serviceCategory: 'BORDER',
        optionKey: 'DOUBLE_SIDE_BORDER',
        inputValue: 500,
        unit: 'MONAI',
        district: 'Coimbatore'
      });
    });

    it('extracts English speech with Tamil district script (சேலம்)', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'I need double side turning work, 120 inches in சேலம்'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('READY_TO_CONFIRM');
      expect(res.body.data.extracted).toMatchObject({
        serviceCategory: 'TURNING',
        optionKey: 'DOUBLE_SIDE_TURNING',
        inputValue: 120,
        unit: 'INCH',
        district: 'Salem'
      });
    });

    it('handles Fixed Amount service (Stand Fitting) without asking for quantity', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'Need Stand fitting in Erode'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('READY_TO_CONFIRM');
      expect(res.body.data.extracted).toMatchObject({
        serviceCategory: 'STAND',
        optionKey: 'FULL_STAND_FITTING',
        inputValue: 1,
        district: 'Erode'
      });
    });
  });

  describe('2. Domain Guardrails, Edge Cases & Conversational Clarification', () => {
    it('does NOT guess quantity for Self 240 Set and asks for Set count', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'I need Self work with 240 Set in Salem'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REVIEW_REQUIRED');
      expect(res.body.data.extracted.serviceCategory).toBe('SELF');
      expect(res.body.data.extracted.optionKey).toBe('240_KAMBI_SET');
      expect(res.body.data.extracted.inputValue).toBeUndefined();
      expect(res.body.data.missingFields).toContain('quantity');
      expect(res.body.data.clarification.field).toBe('quantity');
    });

    it('detects unit mismatch (Border with Inches) without silently accepting wrong unit', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'Double side border 500 inches Coimbatore'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REVIEW_REQUIRED');
      expect(res.body.data.warnings.some((w: any) => w.code === 'UNIT_MISMATCH')).toBe(true);
      expect(res.body.data.uncertainFields).toContain('quantity');
      expect(res.body.data.extracted.inputValue).toBeUndefined();
    });

    it('rejects negative or zero quantities', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'Double side border -50 monai Salem'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REVIEW_REQUIRED');
      expect(res.body.data.warnings.some((w: any) => w.code === 'INVALID_QUANTITY')).toBe(true);
    });

    it('blocks inactive districts (Madurai) and prompts for active district', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'Double side border 500 monai Madurai'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REVIEW_REQUIRED');
      expect(res.body.data.extracted.district).toBeUndefined();
      expect(res.body.data.warnings.some((w: any) => w.code === 'INACTIVE_DISTRICT')).toBe(true);
    });

    it('rejects discontinued M Post mentions', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: 'I need M Post service in Salem'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REVIEW_REQUIRED');
      expect(res.body.data.warnings.some((w: any) => w.code === 'UNSUPPORTED_SERVICE_M_POST')).toBe(true);
      expect(res.body.data.extracted.serviceCategory).toBeUndefined();
    });

    it('asks clarification when service type is missing', async () => {
      const res = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          transcript: '500 monai in Coimbatore'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REVIEW_REQUIRED');
      expect(res.body.data.clarification.field).toBe('service');
    });

    it('executes 4-turn conversational clarification retaining accumulated state', async () => {
      // Turn 1: "I need border work."
      const t1 = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({ transcript: 'I need border work.' });

      expect(t1.body.data.extracted.serviceCategory).toBe('BORDER');
      expect(t1.body.data.clarification.field).toBe('option');

      // Turn 2: "Double side."
      const t2 = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({ transcript: 'Double side.', previousState: t1.body.data.extracted });

      expect(t2.body.data.extracted.optionKey).toBe('DOUBLE_SIDE_BORDER');
      expect(t2.body.data.clarification.field).toBe('quantity');

      // Turn 3: "500."
      const t3 = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({ transcript: '500.', previousState: t2.body.data.extracted });

      expect(t3.body.data.extracted.inputValue).toBe(500);
      expect(t3.body.data.extracted.unit).toBe('MONAI');
      expect(t3.body.data.clarification.field).toBe('district');

      // Turn 4: "Coimbatore."
      const t4 = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({ transcript: 'Coimbatore.', previousState: t3.body.data.extracted });

      expect(t4.body.data.status).toBe('READY_TO_CONFIRM');
      expect(t4.body.data.missingFields).toEqual([]);
      expect(t4.body.data.extracted).toMatchObject({
        serviceId: borderService._id.toString(),
        optionKey: 'DOUBLE_SIDE_BORDER',
        inputValue: 500,
        unit: 'MONAI',
        district: 'Coimbatore'
      });

      // End-to-end Work Request submission using extracted payload + Preferred Master
      const submitRes = await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [
            {
              serviceId: t4.body.data.extracted.serviceId,
              optionKey: t4.body.data.extracted.optionKey,
              inputValue: t4.body.data.extracted.inputValue
            }
          ],
          quantity: 1,
          preferredMasterId: coimbatoreMaster._id.toString(),
          preferredDate1: '2026-12-28',
          location: {
            address: '45 Weaver St',
            city: 'Coimbatore',
            district: t4.body.data.extracted.district,
            pincode: '641001',
            lat: 11.0168,
            lng: 76.9558
          }
        });

      expect(submitRes.status).toBe(201);
      // Backend enforces Admin-configured rate (500 * ₹6 = ₹3000)
      expect(submitRes.body.data.workRequest.estimatedAmount).toBe(3000);
      expect(submitRes.body.data.workRequest.preferredWorkerId).toBe(coimbatoreMaster._id.toString());
    });
  });

  describe('3. Security, RBAC & Audio Upload Validation', () => {
    it('blocks unauthenticated and non-Weaver access to voice endpoints', async () => {
      const noAuth = await request(app).post('/api/voice/extract').send({ transcript: 'border' });
      expect(noAuth.status).toBe(401);

      const workerDeny = await request(app)
        .post('/api/voice/extract')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ transcript: 'border' });
      expect(workerDeny.status).toBe(403);
    });

    it('rejects audio upload without explicit consent and rejects non-audio MIME types', async () => {
      const noConsent = await request(app)
        .post('/api/voice/transcribe')
        .set('Authorization', `Bearer ${weaverToken}`)
        .field('consent', 'false')
        .attach('audio', Buffer.from('dummy-webm'), {
          filename: 'clip.webm',
          contentType: 'audio/webm'
        });
      expect(noConsent.status).toBe(400);

      const badMime = await request(app)
        .post('/api/voice/transcribe')
        .set('Authorization', `Bearer ${weaverToken}`)
        .field('consent', 'true')
        .attach('audio', Buffer.from('not-audio'), {
          filename: 'evil.exe',
          contentType: 'application/octet-stream'
        });
      expect(badMime.status).toBe(400);

      // Valid audio upload when server STT key is absent returns available:false cleanly
      const validClip = await request(app)
        .post('/api/voice/transcribe')
        .set('Authorization', `Bearer ${weaverToken}`)
        .field('consent', 'true')
        .attach('audio', Buffer.from('dummy-webm'), {
          filename: 'clip.webm',
          contentType: 'audio/webm'
        });
      expect(validClip.status).toBe(200);
      expect(validClip.body.data.available).toBe(false);
    });

    it('returns live vocabulary and active districts without M_POST or inactive districts', async () => {
      const vocabRes = await request(app)
        .get('/api/voice/vocabulary')
        .set('Authorization', `Bearer ${weaverToken}`);

      expect(vocabRes.status).toBe(200);
      const categories = vocabRes.body.data.services.map((s: any) => s.category);
      expect(categories).toContain('BORDER');
      expect(categories).not.toContain('M_POST');

      const distNames = vocabRes.body.data.districts.map((d: any) => d.name.en);
      expect(distNames).toContain('Coimbatore');
      expect(distNames).not.toContain('Madurai');
    });
  });
});
