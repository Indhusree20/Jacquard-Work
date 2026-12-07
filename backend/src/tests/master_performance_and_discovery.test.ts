import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import { connectDB, disconnectDB } from '../config/db';
import { User } from '../models/User';
import { Service } from '../models/Service';
import { WorkRequest } from '../models/WorkRequest';
import { Notification } from '../models/Notification';
import { ENV } from '../config/env';

describe('Master Performance Dashboard & Weaver Master Discovery / Preferred Master Suite', () => {
  let adminToken: string;
  let weaverToken: string;
  let masterAToken: string;
  let masterBToken: string;
  let masterFreshToken: string;

  let adminUser: any;
  let weaverUser: any;
  let masterA: any;
  let masterB: any;
  let masterC: any;
  let masterInactive: any;
  let masterUnavailable: any;
  let masterOtherDistrict: any;
  let masterFresh: any;

  let borderService: any;
  let turningService: any;

  const signToken = (user: any) =>
    jwt.sign({ userId: user._id, role: user.role, email: user.email }, ENV.JWT_SECRET, {
      expiresIn: '1h'
    });

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await connectDB();

    const ts = Date.now();

    adminUser = await User.create({
      name: 'Test Admin',
      email: `mp.admin.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'PRIMARY_ADMIN',
      status: 'ACTIVE',
      phone: '9000000010'
    });

    weaverUser = await User.create({
      name: 'Salem Weaver',
      email: `mp.weaver.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'WEAVER',
      status: 'ACTIVE',
      phone: '9000000011',
      location: {
        address: '10 Loom St',
        city: 'Salem',
        district: 'Salem',
        pincode: '636001',
        state: 'Tamil Nadu',
        lat: 11.66,
        lng: 78.14
      }
    });

    // Master A: Active, Salem, supports BORDER & TURNING
    masterA = await User.create({
      name: 'Master Alpha',
      email: `mp.mastera.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE',
      phone: '9888811111',
      experienceYears: 20,
      specialization: ['Border', 'Turning'],
      serviceCategories: ['BORDER', 'TURNING'],
      isAvailable: true,
      location: {
        address: '101 Private Street',
        city: 'Salem',
        district: 'Salem',
        pincode: '636001',
        state: 'Tamil Nadu',
        lat: 11.66,
        lng: 78.14
      }
    });

    // Master B: Active, Salem, supports ONLY BORDER (no TURNING!)
    masterB = await User.create({
      name: 'Master Beta',
      email: `mp.masterb.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE',
      phone: '9888822222',
      experienceYears: 14,
      specialization: ['Border'],
      serviceCategories: ['BORDER'],
      isAvailable: true,
      location: {
        address: '202 Private Street',
        city: 'Salem',
        district: 'Salem',
        pincode: '636002',
        state: 'Tamil Nadu',
        lat: 11.66,
        lng: 78.14
      }
    });

    // Master C: Active, Salem, supports BORDER & BOX
    masterC = await User.create({
      name: 'Master Gamma',
      email: `mp.masterc.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE',
      phone: '9888833333',
      experienceYears: 11,
      specialization: ['Border', 'Box Fitting'],
      serviceCategories: ['BORDER', 'BOX'],
      isAvailable: true,
      location: {
        address: '303 Private Street',
        city: 'Salem',
        district: 'Salem',
        pincode: '636003',
        state: 'Tamil Nadu',
        lat: 11.66,
        lng: 78.14
      }
    });

    // Inactive Master in Salem
    masterInactive = await User.create({
      name: 'Master Inactive',
      email: `mp.inactive.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'INACTIVE',
      phone: '9888844444',
      serviceCategories: ['BORDER', 'TURNING'],
      isAvailable: true,
      location: {
        address: '404 Private St',
        city: 'Salem',
        district: 'Salem',
        pincode: '636001',
        state: 'Tamil Nadu',
        lat: 11.66,
        lng: 78.14
      }
    });

    // Active but Unavailable Master in Salem
    masterUnavailable = await User.create({
      name: 'Master Unavailable',
      email: `mp.unavail.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE',
      phone: '9888855555',
      serviceCategories: ['BORDER', 'TURNING'],
      isAvailable: false,
      location: {
        address: '505 Private St',
        city: 'Salem',
        district: 'Salem',
        pincode: '636001',
        state: 'Tamil Nadu',
        lat: 11.66,
        lng: 78.14
      }
    });

    // Active Master in Erode (different district)
    masterOtherDistrict = await User.create({
      name: 'Master Erode',
      email: `mp.erode.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE',
      phone: '9888866666',
      serviceCategories: ['BORDER', 'TURNING'],
      isAvailable: true,
      location: {
        address: '606 Private St',
        city: 'Erode',
        district: 'Erode',
        pincode: '638001',
        state: 'Tamil Nadu',
        lat: 11.34,
        lng: 77.71
      }
    });

    // Fresh Master with 0 historical requests
    masterFresh = await User.create({
      name: 'Master Fresh',
      email: `mp.fresh.${ts}@jacquard.test`,
      passwordHash: 'dummy',
      role: 'JACQUARD_WORKER',
      status: 'ACTIVE',
      phone: '9888877777',
      serviceCategories: ['SELF'],
      isAvailable: true,
      location: {
        address: '707 Private St',
        city: 'Erode',
        district: 'Erode',
        pincode: '638001',
        state: 'Tamil Nadu',
        lat: 11.34,
        lng: 77.71
      }
    });

    adminToken = signToken(adminUser);
    weaverToken = signToken(weaverUser);
    masterAToken = signToken(masterA);
    masterBToken = signToken(masterB);
    masterFreshToken = signToken(masterFresh);

    borderService = await Service.create({
      name: { en: 'Border Service', ta: 'பார்டர் சேவை' },
      code: `MP_BORDER_${ts}`,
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
        }
      ]
    });

    turningService = await Service.create({
      name: { en: 'Turning Service', ta: 'டர்னிங் சேவை' },
      code: `MP_TURNING_${ts}`,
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
        }
      ]
    });
  });

  afterAll(async () => {
    await disconnectDB();
  });

  describe('1. Eligibility, Discovery, Comparison & Privacy (PII Protection)', () => {
    it('returns only active, available, district-matching, service-capable Masters and hides PII', async () => {
      const res = await request(app)
        .get(`/api/masters/eligible?district=Salem&serviceIds=${turningService._id}`)
        .set('Authorization', `Bearer ${weaverToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const masters = res.body.data.masters;
      const ids = masters.map((m: any) => m._id);

      // Master A supports TURNING in Salem -> included
      expect(ids).toContain(masterA._id.toString());
      // Master B supports only BORDER -> excluded
      expect(ids).not.toContain(masterB._id.toString());
      // Master Inactive, Unavailable, and Erode -> excluded
      expect(ids).not.toContain(masterInactive._id.toString());
      expect(ids).not.toContain(masterUnavailable._id.toString());
      expect(ids).not.toContain(masterOtherDistrict._id.toString());

      // Verify zero PII exposed
      const foundA = masters.find((m: any) => m._id === masterA._id.toString());
      expect(foundA.phone).toBeUndefined();
      expect(foundA.email).toBeUndefined();
      expect(foundA.passwordHash).toBeUndefined();
      expect(foundA.location).toBeUndefined();
      expect(foundA.district).toBe('Salem');
      expect(foundA.availabilityStatus).toBe('AVAILABLE');
      // Insufficient data check when < 2 samples
      expect(foundA.metrics.acceptanceRateSufficient).toBe(false);
      expect(foundA.metrics.acceptanceRate).toBeNull();
      expect(foundA.metrics.completionTimeSufficient).toBe(false);
      expect(foundA.metrics.avgCompletionTimeHours).toBeNull();
    });

    it('supports includeUnavailable=true showing Currently Unavailable badge with selectable=false', async () => {
      const res = await request(app)
        .get(`/api/masters/eligible?district=Salem&serviceIds=${turningService._id}&includeUnavailable=true`)
        .set('Authorization', `Bearer ${weaverToken}`);

      expect(res.status).toBe(200);
      const unavail = res.body.data.masters.find((m: any) => m._id === masterUnavailable._id.toString());
      expect(unavail).toBeDefined();
      expect(unavail.availabilityStatus).toBe('UNAVAILABLE');
      expect(unavail.selectable).toBe(false);
    });

    it('allows Weaver to compare up to 3 Masters and rejects >3', async () => {
      const cmpRes = await request(app)
        .get(`/api/masters/compare?ids=${masterA._id},${masterB._id},${masterC._id}`)
        .set('Authorization', `Bearer ${weaverToken}`);

      expect(cmpRes.status).toBe(200);
      expect(cmpRes.body.data.masters).toHaveLength(3);
      expect(cmpRes.body.data.masters[0].phone).toBeUndefined();
      expect(cmpRes.body.data.masters[0].email).toBeUndefined();

      const tooManyRes = await request(app)
        .get(`/api/masters/compare?ids=${masterA._id},${masterB._id},${masterC._id},${masterOtherDistrict._id}`)
        .set('Authorization', `Bearer ${weaverToken}`);

      expect(tooManyRes.status).toBe(400);
    });

    it('allows Weaver to view permitted public profile without private fields', async () => {
      const profRes = await request(app)
        .get(`/api/masters/${masterB._id}/public-profile?district=Salem&serviceIds=${turningService._id}`)
        .set('Authorization', `Bearer ${weaverToken}`);

      expect(profRes.status).toBe(200);
      expect(profRes.body.data.master.eligible).toBe(false);
      expect(profRes.body.data.master.phone).toBeUndefined();
      expect(profRes.body.data.master.email).toBeUndefined();
    });
  });

  describe('2. Authoritative Backend Preferred Master Validation on Submit', () => {
    const baseLocation = {
      address: '10 Loom St',
      city: 'Salem',
      district: 'Salem',
      pincode: '636001',
      lat: 11.66,
      lng: 78.14
    };

    it('rejects inactive Master selection', async () => {
      const res = await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [{ serviceId: borderService._id, optionKey: 'ONE_SIDE_BORDER', inputValue: 10 }],
          preferredMasterId: masterInactive._id.toString(),
          preferredDate1: '2026-12-10',
          location: baseLocation
        });

      expect(res.status).toBe(400);
    });

    it('rejects currently unavailable Master selection', async () => {
      const res = await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [{ serviceId: borderService._id, optionKey: 'ONE_SIDE_BORDER', inputValue: 10 }],
          preferredMasterId: masterUnavailable._id.toString(),
          preferredDate1: '2026-12-10',
          location: baseLocation
        });

      expect(res.status).toBe(400);
    });

    it('rejects Master without required service capability', async () => {
      const res = await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [{ serviceId: turningService._id, optionKey: 'ONE_SIDE_TURNING', inputValue: 5 }],
          preferredMasterId: masterB._id.toString(), // Master B only supports BORDER
          preferredDate1: '2026-12-10',
          location: baseLocation
        });

      expect(res.status).toBe(400);
    });

    it('rejects Master from a different district', async () => {
      const res = await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [{ serviceId: borderService._id, optionKey: 'ONE_SIDE_BORDER', inputValue: 10 }],
          preferredMasterId: masterOtherDistrict._id.toString(),
          preferredDate1: '2026-12-10',
          location: baseLocation
        });

      expect(res.status).toBe(400);
    });
  });

  describe('3. Preferred Master Workflow vs No-Preference Workflow', () => {
    const baseLocation = {
      address: '10 Loom St',
      city: 'Salem',
      district: 'Salem',
      pincode: '636001',
      lat: 11.66,
      lng: 78.14
    };

    it('persists preferredMasterId, notifies ONLY selected Master, waits for Weaver acknowledgment on decline, and excludes rejecting Master', async () => {
      await Notification.deleteMany({});

      // 1. Submit with Preferred Master A
      const createRes = await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [{ serviceId: borderService._id, optionKey: 'ONE_SIDE_BORDER', inputValue: 12 }],
          preferredMasterId: masterA._id.toString(),
          preferredDate1: '2026-12-12',
          preferredDate2: '2026-12-14',
          location: baseLocation
        });

      expect(createRes.status).toBe(201);
      const wr = createRes.body.data.workRequest;
      expect(wr.preferredWorkerId).toBe(masterA._id.toString());
      expect(wr.preferredStatus).toBe('PENDING');
      expect(wr.estimatedAmount).toBe(72); // 12 * 6 pricing preserved

      // Persistence check via GET
      const getRes = await request(app)
        .get(`/api/work-requests/${wr._id}`)
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.workRequest.preferredWorkerId._id).toBe(masterA._id.toString());
      // Ensure private PII isn't leaked on preferredWorkerId
      expect(getRes.body.data.workRequest.preferredWorkerId.phone).toBeUndefined();
      expect(getRes.body.data.workRequest.preferredWorkerId.email).toBeUndefined();

      // Exclusive notification check: Master A notified, Master B NOT notified
      const notifsA = await Notification.find({ userId: masterA._id, 'metadata.requestId': wr.requestId });
      const notifsB = await Notification.find({ userId: masterB._id, 'metadata.requestId': wr.requestId });
      expect(notifsA.length).toBe(1);
      expect(notifsB.length).toBe(0);

      // Master B cannot see pending preferred request
      const availB1 = await request(app)
        .get('/api/work-requests?scope=available')
        .set('Authorization', `Bearer ${masterBToken}`);
      expect(availB1.body.data.requests.some((r: any) => r._id === wr._id)).toBe(false);

      // 2. Master A declines
      const declineRes = await request(app)
        .post(`/api/work-requests/${wr._id}/decline`)
        .set('Authorization', `Bearer ${masterAToken}`)
        .send({ reason: 'Booked on that day' });
      expect(declineRes.status).toBe(200);
      expect(declineRes.body.data.workRequest.preferredStatus).toBe('DECLINED');

      // Master B STILL cannot see it until Weaver explicitly acknowledges/releases
      const availB2 = await request(app)
        .get('/api/work-requests?scope=available')
        .set('Authorization', `Bearer ${masterBToken}`);
      expect(availB2.body.data.requests.some((r: any) => r._id === wr._id)).toBe(false);

      // 3. Weaver acknowledges and allows other masters
      const allowRes = await request(app)
        .post(`/api/work-requests/${wr._id}/allow-other-masters`)
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({});
      expect(allowRes.status).toBe(200);
      expect(allowRes.body.data.workRequest.preferredStatus).toBe('RELEASED');

      // Now Master B sees it, Master A remains excluded
      const availB3 = await request(app)
        .get('/api/work-requests?scope=available')
        .set('Authorization', `Bearer ${masterBToken}`);
      expect(availB3.body.data.requests.some((r: any) => r._id === wr._id)).toBe(true);

      const availA3 = await request(app)
        .get('/api/work-requests?scope=available')
        .set('Authorization', `Bearer ${masterAToken}`);
      expect(availA3.body.data.requests.some((r: any) => r._id === wr._id)).toBe(false);
    });

    it('preserves original auto-broadcast workflow when no preferred Master is selected', async () => {
      const res = await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [{ serviceId: borderService._id, optionKey: 'ONE_SIDE_BORDER', inputValue: 10 }],
          preferredDate1: '2026-12-16',
          location: baseLocation
        });

      expect(res.status).toBe(201);
      const wr = res.body.data.workRequest;
      expect(wr.preferredStatus).toBe('NONE');
      expect(wr.preferredWorkerId).toBeUndefined();

      const availB = await request(app)
        .get('/api/work-requests?scope=available')
        .set('Authorization', `Bearer ${masterBToken}`);
      expect(availB.body.data.requests.some((r: any) => r._id === wr._id)).toBe(true);
    });
  });

  describe('4. Master Performance Dashboard Analytics, RBAC, IDOR & Empty States', () => {
    it('returns zeroed metrics and empty charts safely when Master has no historical data', async () => {
      const res = await request(app)
        .get('/api/masters/performance/analytics?range=6m')
        .set('Authorization', `Bearer ${masterFreshToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.kpis).toMatchObject({
        totalRequestsReceived: 0,
        completedWorks: 0,
        pendingWorks: 0,
        acceptedRequests: 0,
        rejectedRequests: 0,
        monthlyEarnings: 0,
        avgCompletionTimeHours: null,
        acceptanceRate: null
      });
      expect(res.body.data.charts.monthlyCompletion).toEqual([]);
      expect(res.body.data.charts.serviceDistribution).toEqual([]);
    });

    it('prevents IDOR & unauthorized access to private Master analytics', async () => {
      // Master A trying to view Master B's analytics -> 403
      const idorRes = await request(app)
        .get(`/api/masters/performance/analytics?workerId=${masterB._id}`)
        .set('Authorization', `Bearer ${masterAToken}`);
      expect(idorRes.status).toBe(403);

      // Weaver trying to view Master analytics -> 403
      const weaverDeny = await request(app)
        .get('/api/masters/performance/summary')
        .set('Authorization', `Bearer ${weaverToken}`);
      expect(weaverDeny.status).toBe(403);

      // Admin CAN view specified Master analytics -> 200
      const adminOk = await request(app)
        .get(`/api/masters/performance/summary?workerId=${masterA._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminOk.status).toBe(200);
    });

    it('calculates KPIs, earnings, average completion time, acceptance rate, and charts strictly from DB records', async () => {
      const baseLoc = {
        address: '10 Loom St',
        city: 'Salem',
        district: 'Salem',
        pincode: '636001',
        lat: 11.66,
        lng: 78.14
      };

      // Create 2 completed requests for Master A with known start/end timestamps and 1 pending direct request
      // Request 1: Turning 5 inches = ₹500 + ₹100 petrol = ₹600, PAID, 4.0 hrs duration
      const req1Create = await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [{ serviceId: turningService._id, optionKey: 'ONE_SIDE_TURNING', inputValue: 5 }],
          preferredMasterId: masterA._id.toString(),
          preferredDate1: '2026-12-20',
          location: baseLoc
        });
      const wr1Id = req1Create.body.data.workRequest._id;

      await request(app)
        .post(`/api/work-requests/${wr1Id}/master-charges`)
        .set('Authorization', `Bearer ${masterAToken}`)
        .send({ selectedDate: '2026-12-20', petrolAllowance: 100, viluthuCharge: 0 });

      await request(app)
        .post(`/api/work-requests/${wr1Id}/user-confirm-final`)
        .set('Authorization', `Bearer ${weaverToken}`);

      await request(app)
        .post(`/api/work-requests/${wr1Id}/start`)
        .set('Authorization', `Bearer ${masterAToken}`);

      await request(app)
        .post(`/api/work-requests/${wr1Id}/complete`)
        .set('Authorization', `Bearer ${masterAToken}`)
        .send({ paymentStatus: 'PAID', paymentMode: 'CASH', paidAmount: 600 });

      // Set deterministic 4 hours elapsed on wr1
      const end1 = new Date();
      const start1 = new Date(end1.getTime() - 4 * 60 * 60 * 1000);
      await WorkRequest.findByIdAndUpdate(wr1Id, { startedAt: start1, completedAt: end1, paidAt: end1 });

      // Request 2: Border 10 monai = ₹60, completed UNPAID (should NOT count in realized earnings!), 2.0 hrs duration
      const req2Create = await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [{ serviceId: borderService._id, optionKey: 'ONE_SIDE_BORDER', inputValue: 10 }],
          preferredMasterId: masterA._id.toString(),
          preferredDate1: '2026-12-22',
          location: baseLoc
        });
      const wr2Id = req2Create.body.data.workRequest._id;

      await request(app)
        .post(`/api/work-requests/${wr2Id}/master-charges`)
        .set('Authorization', `Bearer ${masterAToken}`)
        .send({ selectedDate: '2026-12-22', petrolAllowance: 0, viluthuCharge: 0 });

      await request(app)
        .post(`/api/work-requests/${wr2Id}/user-confirm-final`)
        .set('Authorization', `Bearer ${weaverToken}`);

      await request(app)
        .post(`/api/work-requests/${wr2Id}/start`)
        .set('Authorization', `Bearer ${masterAToken}`);

      await request(app)
        .post(`/api/work-requests/${wr2Id}/complete`)
        .set('Authorization', `Bearer ${masterAToken}`)
        .send({ paymentStatus: 'UNPAID' });

      const end2 = new Date();
      const start2 = new Date(end2.getTime() - 2 * 60 * 60 * 1000);
      await WorkRequest.findByIdAndUpdate(wr2Id, { startedAt: start2, completedAt: end2 });

      // Request 3: Pending direct preferred request (must count as pending, NOT rejected!)
      await request(app)
        .post('/api/work-requests')
        .set('Authorization', `Bearer ${weaverToken}`)
        .send({
          items: [{ serviceId: borderService._id, optionKey: 'ONE_SIDE_BORDER', inputValue: 5 }],
          preferredMasterId: masterA._id.toString(),
          preferredDate1: '2026-12-24',
          location: baseLoc
        });

      const analyticsRes = await request(app)
        .get('/api/masters/performance/analytics?range=30d')
        .set('Authorization', `Bearer ${masterAToken}`);

      expect(analyticsRes.status).toBe(200);
      const { kpis, charts, sections } = analyticsRes.body.data;

      // Master A had: 1 declined earlier (from section 3) + 2 completed + 1 pending = 4 total
      expect(kpis.totalRequestsReceived).toBe(4);
      expect(kpis.completedWorks).toBe(2);
      expect(kpis.pendingWorks).toBe(1);
      expect(kpis.acceptedRequests).toBe(2);
      expect(kpis.rejectedRequests).toBe(1); // Only the actually declined one, NOT pending!
      expect(kpis.acceptanceRate).toBe(50); // 2 accepted / 4 eligible
      expect(kpis.monthlyEarnings).toBe(600); // Only PAID wr1 (₹600), excludes UNPAID wr2 (₹60)
      expect(kpis.pendingUnpaidEarnings).toBe(60);
      expect(kpis.avgCompletionTimeHours).toBe(3); // avg of 4h and 2h = 3.0h
      expect(kpis.timedCompletionCount).toBe(2);

      expect(charts.monthlyCompletion.length).toBeGreaterThanOrEqual(1);
      expect(charts.serviceDistribution.some((s: any) => s.category === 'TURNING')).toBe(true);
      expect(charts.serviceDistribution.some((s: any) => s.category === 'BORDER')).toBe(true);
      expect(sections.recentlyCompleted.length).toBe(2);
      expect(sections.serviceWisePerformance.length).toBeGreaterThanOrEqual(2);
      expect(sections.monthlySummary.length).toBeGreaterThanOrEqual(1);

      // Invalid custom range rejected with 400
      const badRangeRes = await request(app)
        .get('/api/masters/performance/analytics?range=custom&startDate=2026-12-30&endDate=2026-12-01')
        .set('Authorization', `Bearer ${masterAToken}`);
      expect(badRangeRes.status).toBe(400);
    });
  });
});
