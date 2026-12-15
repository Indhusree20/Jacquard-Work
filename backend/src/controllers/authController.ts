import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import mongoose from 'mongoose';
import { User, IUser, UserRole } from '../models/User';

import { District } from '../models/District';
import { Admin } from '../models/Admin';
import { ENV } from '../config/env';
import { AuthRequest } from '../middlewares/auth';
import { recordAuditLog } from '../middlewares/audit';

import { OAuth2Client } from 'google-auth-library';

const googleClient = new OAuth2Client(ENV.GOOGLE_CLIENT_ID);

interface GoogleVerifiedPayload {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  email_verified?: boolean;
}

const verifyGoogleToken = async (token: string): Promise<GoogleVerifiedPayload> => {
  if (ENV.GOOGLE_CLIENT_ID) {
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: token,
        audience: ENV.GOOGLE_CLIENT_ID
      });
      const payload = ticket.getPayload();
      if (payload && payload.email && payload.sub) {
        return {
          sub: payload.sub,
          email: payload.email,
          name: payload.name || payload.email.split('@')[0],
          picture: payload.picture,
          email_verified: payload.email_verified
        };
      }
    } catch (err: any) {
      console.warn('[GoogleAuth] Primary token verification warning:', err.message);
    }
  }

  // Development/Test simulated tokens (e.g. test_google_user@example.com)
  if (token.startsWith('test_google_') || (process.env.NODE_ENV !== 'production' && token.startsWith('mock_google_'))) {
    const emailPart = token.replace(/^(test_google_|mock_google_)/, '');
    const email = (emailPart.includes('@') ? emailPart : `${emailPart}@gmail.com`).trim().toLowerCase();
    return {
      sub: `google_sub_${email.replace(/[^a-zA-Z0-9]/g, '_')}`,
      email,
      name: email.split('@')[0],
      email_verified: true
    };
  }

  // Secondary tokeninfo verification via Google OAuth endpoint
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`);
    if (res.ok) {
      const data: any = await res.json();
      if (data.email && data.sub) {
        return {
          sub: data.sub,
          email: data.email,
          name: data.name || data.email.split('@')[0],
          picture: data.picture,
          email_verified: data.email_verified === 'true' || data.email_verified === true
        };
      }
    }
  } catch (err) {
    // ignore
  }

  throw new Error('Invalid or expired Google authentication token.');
};

const generateToken = (user: IUser): string => {
  return jwt.sign(
    {
      userId: user._id,
      role: user.role,
      email: user.email
    },
    ENV.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Invalid email address'),
  phone: z.string().trim().min(10, 'Valid 10-digit phone number is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
  role: z.enum(['WEAVER', 'JACQUARD_WORKER']),
  districtId: z.string().optional(),
  district: z.string().optional(),
  experienceYears: z.number().optional(),
  specialization: z.array(z.string()).optional(),
  serviceCategories: z.array(z.string()).optional(),
  loomCount: z.number().optional(),
  businessName: z.string().optional(),
  preferredLanguage: z.enum(['en', 'ta']).optional(),
  location: z
    .object({
      buildingNumber: z.string().trim().optional(),
      address: z.string().optional(),
      landmark: z.string().optional(),
      city: z.string().optional(),
      district: z.string().optional(),
      districtId: z.string().optional(),
      pincode: z.string().optional(),
      state: z.string().default('Tamil Nadu'),
      lat: z.number().optional(),
      lng: z.number().optional()
    })
    .optional()
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword']
});

const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required')
});


export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const validatedData = registerSchema.parse(req.body);
    const normalizedEmail = validatedData.email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      res.status(409).json({
        success: false,
        message: 'An account with this email address already exists. Please log in instead.'
      });
      return;
    }

    // Resolve and validate district from Admin District Master
    const districtQuery = validatedData.districtId || validatedData.location?.districtId;
    const districtName = validatedData.district || validatedData.location?.district;

    if (!districtQuery && !districtName) {
      res.status(400).json({
        success: false,
        message: 'District is required. Please select your district.'
      });
      return;
    }

    let districtDoc = null;
    if (districtQuery && mongoose.Types.ObjectId.isValid(districtQuery)) {
      districtDoc = await District.findById(districtQuery);
    } else if (districtName) {
      districtDoc = await District.findOne({
        $or: [
          { 'name.en': { $regex: new RegExp(`^${districtName.trim()}$`, 'i') } },
          { 'name.ta': districtName.trim() },
          { code: districtName.trim().toUpperCase() }
        ]
      });
    } else if (districtQuery) {
      districtDoc = await District.findOne({
        $or: [
          { 'name.en': { $regex: new RegExp(`^${districtQuery.trim()}$`, 'i') } },
          { code: districtQuery.trim().toUpperCase() }
        ]
      });
    }

    if (!districtDoc || !districtDoc.active) {
      res.status(400).json({
        success: false,
        message: 'This district is currently unavailable for registration. Please select another active district.'
      });
      return;
    }

    const defaultDistrictName = districtDoc.name.en;
    const defaultDistrictId = districtDoc._id;

    const resolvedBuildingNumber = validatedData.location?.buildingNumber?.trim() || undefined;
    const resolvedCity = validatedData.location?.city || defaultDistrictName;
    const resolvedAddress =
      validatedData.location?.address ||
      (resolvedBuildingNumber
        ? `${resolvedBuildingNumber}, ${resolvedCity} Handloom Cluster`
        : `${resolvedCity} Handloom Cluster`);
    const resolvedPincode = validatedData.location?.pincode || '636001';
    const resolvedState = validatedData.location?.state || districtDoc.state || 'Tamil Nadu';
    const resolvedLat = validatedData.location?.lat ?? 11.6643;
    const resolvedLng = validatedData.location?.lng ?? 78.146;

    const resolvedLocation = {
      ...(resolvedBuildingNumber ? { buildingNumber: resolvedBuildingNumber } : {}),
      address: resolvedAddress,
      landmark: validatedData.location?.landmark,
      city: resolvedCity,
      district: defaultDistrictName,
      districtId: defaultDistrictId,
      pincode: resolvedPincode,
      state: resolvedState,
      lat: resolvedLat,
      lng: resolvedLng
    };

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(validatedData.password, salt);

    const newUser = await User.create({
      name: validatedData.name.trim(),
      email: normalizedEmail,
      phone: validatedData.phone.trim(),
      passwordHash,
      role: validatedData.role,
      authProvider: 'local',
      experienceYears: validatedData.experienceYears,
      specialization: validatedData.specialization,
      serviceCategories: validatedData.serviceCategories,
      loomCount: validatedData.loomCount,
      businessName: validatedData.businessName,
      preferredLanguage: validatedData.preferredLanguage || 'en',
      location: resolvedLocation,
      status: 'ACTIVE'
    });

    const token = generateToken(newUser);

    const userObj = newUser.toObject();
    delete (userObj as any).passwordHash;

    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      data: {
        token,
        user: userObj
      }
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
      return;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
      return;
    }

    if (user.status === 'SUSPENDED' || user.status === 'INACTIVE') {
      res.status(403).json({
        success: false,
        message: 'Account is suspended or deactivated. Contact platform administrator.'
      });
      return;
    }

    let adminPermissions: string[] = [];
    if (user.role === 'ADMIN' || user.role === 'PRIMARY_ADMIN') {
      if (user.role === 'PRIMARY_ADMIN') {
        adminPermissions = [
          'MANAGE_USERS',
          'MANAGE_WORKERS',
          'MANAGE_WEAVERS',
          'MANAGE_ADMINS',
          'MANAGE_WORK_TYPES',
          'MANAGE_PRICING',
          'MANAGE_JOBS',
          'MANAGE_QUOTES',
          'VIEW_REPORTS',
          'MANAGE_SETTINGS'
        ];
      } else {
        const adminDoc = await Admin.findOne({ userId: user._id, status: 'ACTIVE' });
        adminPermissions = adminDoc ? adminDoc.permissions : [];
      }
    }

    const token = generateToken(user);
    const userObj = user.toObject();
    delete (userObj as any).passwordHash;

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        token,
        user: {
          ...userObj,
          permissions: adminPermissions
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const googleAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { token, credential, role: requestedRole, districtId, district, businessName, loomCount, experienceYears, specialization, preferredLanguage } = req.body;
    const googleToken = credential || token;

    if (!googleToken) {
      res.status(400).json({
        success: false,
        message: 'Google authentication credential is required.'
      });
      return;
    }

    let verifiedPayload: GoogleVerifiedPayload;
    try {
      verifiedPayload = await verifyGoogleToken(googleToken);
    } catch (verifyErr: any) {
      res.status(401).json({
        success: false,
        message: 'Google authentication verification failed: ' + (verifyErr.message || 'Invalid token')
      });
      return;
    }

    const normalizedEmail = verifiedPayload.email.trim().toLowerCase();

    // 1. Check if user already exists by Google ID or by normalized email
    let user = await User.findOne({
      $or: [
        { googleId: verifiedPayload.sub },
        { email: normalizedEmail }
      ]
    });

    if (user) {
      // User exists -> Check status
      if (user.status === 'SUSPENDED' || user.status === 'INACTIVE') {
        res.status(403).json({
          success: false,
          message: 'Account is suspended or deactivated. Contact platform administrator.'
        });
        return;
      }

      // Safely link Google identity if not already linked
      let updated = false;
      if (!user.googleId) {
        user.googleId = verifiedPayload.sub;
        user.googleLinkedAt = new Date();
        user.authProvider = user.passwordHash ? 'both' : 'google';
        updated = true;
      }

      if (!user.avatar && verifiedPayload.picture) {
        user.avatar = verifiedPayload.picture;
        updated = true;
      }

      if (updated) {
        await user.save();
      }

      let adminPermissions: string[] = [];
      if (user.role === 'ADMIN' || user.role === 'PRIMARY_ADMIN') {
        if (user.role === 'PRIMARY_ADMIN') {
          adminPermissions = [
            'MANAGE_USERS',
            'MANAGE_WORKERS',
            'MANAGE_WEAVERS',
            'MANAGE_ADMINS',
            'MANAGE_WORK_TYPES',
            'MANAGE_PRICING',
            'MANAGE_JOBS',
            'MANAGE_QUOTES',
            'VIEW_REPORTS',
            'MANAGE_SETTINGS'
          ];
        } else {
          const adminDoc = await Admin.findOne({ userId: user._id, status: 'ACTIVE' });
          adminPermissions = adminDoc ? adminDoc.permissions : [];
        }
      }

      const authToken = generateToken(user);
      const userObj = user.toObject();
      delete (userObj as any).passwordHash;

      res.status(200).json({
        success: true,
        message: 'Google login successful.',
        data: {
          token: authToken,
          user: {
            ...userObj,
            permissions: adminPermissions
          }
        }
      });
      return;
    }

    // 2. User does NOT exist -> Create permitted account
    if (requestedRole === 'ADMIN' || requestedRole === 'PRIMARY_ADMIN') {
      res.status(403).json({
        success: false,
        message: 'Administrative accounts cannot be created via public Google authentication.'
      });
      return;
    }

    const role: UserRole = requestedRole === 'JACQUARD_WORKER' ? 'JACQUARD_WORKER' : 'WEAVER';

    // Resolve district from active districts master
    let districtDoc = null;
    if (districtId && mongoose.Types.ObjectId.isValid(districtId)) {
      districtDoc = await District.findOne({ _id: districtId, active: true });
    } else if (district) {
      districtDoc = await District.findOne({
        $or: [
          { 'name.en': { $regex: new RegExp(`^${district.trim()}$`, 'i') } },
          { 'name.ta': district.trim() },
          { code: district.trim().toUpperCase() }
        ],
        active: true
      });
    }

    // If no active district specified, select the first active district (e.g. Salem)
    if (!districtDoc) {
      districtDoc = await District.findOne({ active: true }).sort({ displayOrder: 1 });
    }

    const defaultDistrictName = districtDoc ? districtDoc.name.en : 'Salem';
    const defaultDistrictId = districtDoc ? districtDoc._id : undefined;

    const resolvedBuildingNumber = req.body.location?.buildingNumber?.trim() || undefined;
    const resolvedLocation = {
      ...(resolvedBuildingNumber ? { buildingNumber: resolvedBuildingNumber } : {}),
      address:
        req.body.location?.address ||
        (resolvedBuildingNumber
          ? `${resolvedBuildingNumber}, ${defaultDistrictName} Handloom Cluster`
          : `${defaultDistrictName} Handloom Cluster`),
      landmark: req.body.location?.landmark,
      city: req.body.location?.city || defaultDistrictName,
      district: defaultDistrictName,
      districtId: defaultDistrictId,
      pincode: req.body.location?.pincode || '636001',
      state: 'Tamil Nadu',
      lat: req.body.location?.lat ?? 11.6643,
      lng: req.body.location?.lng ?? 78.146
    };

    const newUser = await User.create({
      name: req.body.name || verifiedPayload.name,
      email: normalizedEmail,
      phone: req.body.phone || '',
      role,
      status: 'ACTIVE',
      authProvider: 'google',
      googleId: verifiedPayload.sub,
      googleLinkedAt: new Date(),
      avatar: verifiedPayload.picture,
      preferredLanguage: preferredLanguage || 'en',
      businessName: role === 'WEAVER' ? (businessName || `${verifiedPayload.name} Handlooms`) : undefined,
      loomCount: role === 'WEAVER' ? (Number(loomCount) || 4) : undefined,
      experienceYears: role === 'JACQUARD_WORKER' ? (Number(experienceYears) || 5) : undefined,
      specialization: role === 'JACQUARD_WORKER' ? (Array.isArray(specialization) ? specialization : (specialization ? specialization.split(',').map((s: string) => s.trim()) : ['Jacquard Box Setup'])) : undefined,
      serviceCategories: role === 'JACQUARD_WORKER' && Array.isArray(req.body.serviceCategories) ? req.body.serviceCategories : undefined,
      location: resolvedLocation
    });

    const authToken = generateToken(newUser);
    const userObj = newUser.toObject();
    delete (userObj as any).passwordHash;

    res.status(201).json({
      success: true,
      message: 'Account created successfully with Google.',
      data: {
        token: authToken,
        user: userObj
      }
    });
  } catch (error) {
    next(error);
  }
};


export const getMe = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated.' });
      return;
    }

    const user = await User.findById(req.user._id).select('-passwordHash');
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    let permissions: string[] = [];
    if (user.role === 'PRIMARY_ADMIN') {
      permissions = [
        'MANAGE_USERS',
        'MANAGE_WORKERS',
        'MANAGE_WEAVERS',
        'MANAGE_ADMINS',
        'MANAGE_WORK_TYPES',
        'MANAGE_PRICING',
        'MANAGE_JOBS',
        'MANAGE_QUOTES',
        'VIEW_REPORTS',
        'MANAGE_SETTINGS'
      ];
    } else if (user.role === 'ADMIN') {
      const adminDoc = await Admin.findOne({ userId: user._id, status: 'ACTIVE' });
      permissions = adminDoc ? adminDoc.permissions : [];
    }

    res.status(200).json({
      success: true,
      data: {
        user: {
          ...user.toObject(),
          permissions
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated.' });
      return;
    }

    const {
      name,
      phone,
      businessName,
      loomCount,
      experienceYears,
      specialization,
      serviceCategories,
      location,
      preferredLanguage,
      isAvailable
    } = req.body;

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        ...(name && { name }),
        ...(phone && { phone }),
        ...(businessName !== undefined && { businessName }),
        ...(loomCount !== undefined && { loomCount }),
        ...(experienceYears !== undefined && { experienceYears }),
        ...(specialization && { specialization }),
        ...(Array.isArray(serviceCategories) && { serviceCategories }),
        ...(location && { location }),
        ...(preferredLanguage && { preferredLanguage }),
        ...(isAvailable !== undefined && { isAvailable })
      },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    await recordAuditLog(req, 'UPDATE_PROFILE', 'User', req.user._id.toString());

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: { user: updatedUser }
    });
  } catch (error) {
    next(error);
  }
};
