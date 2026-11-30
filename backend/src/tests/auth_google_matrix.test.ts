import request from 'supertest';
import app from '../app';
import { connectDB, disconnectDB } from '../config/db';
import { seedDatabase } from '../seeds/seed';
import { User } from '../models/User';
import { WorkRequest } from '../models/WorkRequest';
import { Service } from '../models/Service';

describe('Comprehensive Production-Grade Authentication & Google Login Test Matrix', () => {
  let createdWeaverId: string;
  let createdWorkerId: string;
  let weaverToken: string;
  let workerToken: string;
  let adminToken: string;
  let primaryAdminToken: string;
  let sampleService: any;
  let linkedWorkRequestId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await connectDB();
    await seedDatabase();

    sampleService = await Service.findOne({ active: true });
  });

  afterAll(async () => {
    await disconnectDB();
  });

  describe('PART 1 & 2: Persistent Registration & Email Normalization', () => {
    it('TEST 1: New Weaver registers -> Account created once in database', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Arunachalam Weaver',
          email: 'Arunachalam.Weaver@Example.com', // mixed case for normalization test
          phone: '9842100001',
          password: 'Password@123',
          confirmPassword: 'Password@123',
          role: 'WEAVER',
          businessName: 'Arunachalam Silks',
          loomCount: 6,
          district: 'Salem',
          location: {
            address: '50, Ammapet Main Rd',
            city: 'Salem',
            district: 'Salem',
            pincode: '636003',
            lat: 11.658,
            lng: 78.175
          }
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe('arunachalam.weaver@example.com');
      expect(res.body.data.user.role).toBe('WEAVER');
      createdWeaverId = res.body.data.user._id;
      weaverToken = res.body.data.token;

      // Verify database record
      const dbUser = await User.findById(createdWeaverId);
      expect(dbUser).toBeDefined();
      expect(dbUser?.email).toBe('arunachalam.weaver@example.com');
      expect(dbUser?.authProvider).toBe('local');
    });

    it('TEST 6: Attempt to register with the same email again -> Prevented with 409 Conflict', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Duplicate Arunachalam',
          email: 'ARUNACHALAM.WEAVER@example.com',
          phone: '9842100002',
          password: 'AnotherPassword@123',
          confirmPassword: 'AnotherPassword@123',
          role: 'WEAVER',
          district: 'Salem'
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already exists');
    });

    it('should register a Jacquard Worker account', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Perumal Master',
          email: 'perumal.master@example.com',
          phone: '9842100003',
          password: 'Password@123',
          confirmPassword: 'Password@123',
          role: 'JACQUARD_WORKER',
          experienceYears: 18,
          specialization: ['Jacquard Box Setup', 'Card Punching'],
          district: 'Salem'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      createdWorkerId = res.body.data.user._id;
      workerToken = res.body.data.token;
    });
  });

  describe('PART 3, 4 & 5: Login, Session Persistence & Auth Initialization', () => {
    it('TEST 3: Login with same email & password -> Authenticates existing account without creating duplicate', async () => {
      const userCountBefore = await User.countDocuments();

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'arunachalam.weaver@example.com',
          password: 'Password@123'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user._id).toBe(createdWeaverId);
      expect(res.body.data.user.role).toBe('WEAVER');

      const userCountAfter = await User.countDocuments();
      expect(userCountAfter).toBe(userCountBefore); // No new record created during login
    });

    it('TEST 19: Case insensitive email normalization during login', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: '  ARUNACHALAM.WEAVER@EXAMPLE.COM  ',
          password: 'Password@123'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user._id).toBe(createdWeaverId);
    });

    it('TEST 4: Auth initialization / Session restoration via GET /api/auth/me', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${weaverToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user._id).toBe(createdWeaverId);
      expect(res.body.data.user.email).toBe('arunachalam.weaver@example.com');
    });

    it('TEST 18: Invalid or expired token rejected with 401', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid_or_expired_jwt_token');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('PART 7, 8, 9 & 13: Google Authentication & Account Linking', () => {
    it('Create a sample Work Request for existing weaver before Google Linking', async () => {
      if (sampleService) {
        const wr = await WorkRequest.create({
          requestId: 'WR-AUTH-TEST-001',
          weaverId: createdWeaverId,
          serviceId: sampleService._id,
          quantity: 2,
          requiredDate: new Date(),
          items: [],
          location: {
            address: '50, Ammapet Main Rd',
            city: 'Salem',
            district: 'Salem',
            pincode: '636003',
            state: 'Tamil Nadu',
            lat: 11.658,
            lng: 78.175
          },
          status: 'REQUESTED',
          paymentStatus: 'UNPAID'
        });
        linkedWorkRequestId = wr._id.toString();
      }
    });

    it('TEST 7: Existing password account uses Google Login -> Safely links Google identity to SAME user record without duplicate', async () => {
      const userCountBefore = await User.countDocuments();

      const res = await request(app)
        .post('/api/auth/google')
        .send({
          credential: 'test_google_arunachalam.weaver@example.com'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user._id).toBe(createdWeaverId); // Same user ID preserved!
      expect(res.body.data.user.role).toBe('WEAVER');

      // Check database
      const dbUser = await User.findById(createdWeaverId);
      expect(dbUser).toBeDefined();
      expect(dbUser?.googleId).toBeDefined();
      expect(dbUser?.authProvider).toBe('both'); // Now linked with both password + google

      const userCountAfter = await User.countDocuments();
      expect(userCountAfter).toBe(userCountBefore); // Zero duplicate records!

      // TEST 21: Verify existing work requests remain connected to the same user
      if (linkedWorkRequestId) {
        const wr = await WorkRequest.findById(linkedWorkRequestId);
        expect(wr?.weaverId.toString()).toBe(createdWeaverId);
      }
    });

    it('TEST 8: New Google user with no existing account -> Creates ONE permitted account', async () => {
      const res = await request(app)
        .post('/api/auth/google')
        .send({
          credential: 'test_google_new.artisan.art@gmail.com',
          name: 'New Google Artisan',
          role: 'JACQUARD_WORKER',
          district: 'Salem',
          experienceYears: 12
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('new.artisan.art@gmail.com');
      expect(res.body.data.user.role).toBe('JACQUARD_WORKER');
      expect(res.body.data.user.authProvider).toBe('google');

      const createdGoogleUserId = res.body.data.user._id;

      // TEST 9 & 11: Subsequent Google login returns the exact same user account
      const loginAgainRes = await request(app)
        .post('/api/auth/google')
        .send({
          credential: 'test_google_new.artisan.art@gmail.com'
        });

      expect(loginAgainRes.status).toBe(200);
      expect(loginAgainRes.body.data.user._id).toBe(createdGoogleUserId);
    });

    it('TEST 20: Google registration cannot assign ADMIN or PRIMARY_ADMIN roles', async () => {
      const res = await request(app)
        .post('/api/auth/google')
        .send({
          credential: 'test_google_hacker.attempt@gmail.com',
          role: 'ADMIN'
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Administrative accounts cannot be created');
    });
  });

  describe('PART 6, 12, 14, 15, 16 & 17: Role-Based Access Control & Redirection', () => {
    it('TEST 14 & 15: Primary Admin & Sub Admin login & permissions', async () => {
      const primaryRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@jacquardwork.in',
          password: 'Admin@123456'
        });

      expect(primaryRes.status).toBe(200);
      expect(primaryRes.body.data.user.role).toBe('PRIMARY_ADMIN');
      expect(primaryRes.body.data.user.permissions).toContain('MANAGE_USERS');
      primaryAdminToken = primaryRes.body.data.token;

      const subAdminRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'salem.admin@jacquardwork.in',
          password: 'Admin@123456'
        });

      expect(subAdminRes.status).toBe(200);
      expect(subAdminRes.body.data.user.role).toBe('ADMIN');
      adminToken = subAdminRes.body.data.token;
    });

    it('TEST 16: Weaver attempting Admin protected endpoint is denied access (403)', async () => {
      const res = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${weaverToken}`);

      expect(res.status).toBe(403);
    });

    it('TEST 17: Master attempting Admin protected endpoint is denied access (403)', async () => {
      const res = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${workerToken}`);

      expect(res.status).toBe(403);
    });

    it('Admin allowed access to Admin protected endpoint', async () => {
      const res = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${primaryAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.stats).toBeDefined();
    });
  });
});
