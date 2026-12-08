import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  mfaEnabled: { type: Boolean, default: false }
}, { timestamps: true });

const sessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  stepUpRequired: { type: Boolean, default: false },
  consecutiveHigh: { type: Number, default: 0 },
  lastRisk: { type: String, enum: ['none', 'low', 'medium', 'high'], default: 'none' }
}, { timestamps: true });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Only aggregated timing features are kept; never plaintext typed content or passwords.
const typingSampleSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  context: { type: String, enum: ['enrollment'], required: true },
  dwellTimes: { type: Map, of: Number, required: true },
  flightTimes: { type: Map, of: Number, required: true },
  keyCount: { type: Number, required: true },
  expiresAt: { type: Date, required: true }
}, { timestamps: true });
typingSampleSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const typingProfileSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  meanDwell: { type: Map, of: Number, required: true },
  stdDwell: { type: Map, of: Number, required: true },
  meanFlight: { type: Map, of: Number, required: true },
  stdFlight: { type: Map, of: Number, required: true },
  sampleCount: { type: Number, required: true }
}, { timestamps: true });

const riskSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true },
  similarityScore: { type: Number, default: null },
  riskLevel: { type: String, enum: ['low', 'medium', 'high', 'inconclusive'], required: true },
  actionTaken: { type: String, enum: ['none', 'log', 'verify', 'logout', 'wait'], required: true },
  matchedFeatures: { type: Number, default: 0 },
  coverage: { type: Number, default: 0 }
}, { timestamps: true });
riskSchema.index({ userId: 1, createdAt: -1 });

const evaluationSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  label: { type: String, enum: ['genuine', 'impostor'], required: true },
  score: { type: Number, default: null },
  status: { type: String, enum: ['scored', 'inconclusive'], required: true },
  matchedFeatures: { type: Number, required: true },
  coverage: { type: Number, required: true }
}, { timestamps: true });

export const User = model('User', userSchema);
export const Session = model('Session', sessionSchema);
export const TypingSample = model('TypingSample', typingSampleSchema);
export const TypingProfile = model('TypingProfile', typingProfileSchema);
export const SessionRiskEvent = model('SessionRiskEvent', riskSchema);
export const EvaluationSample = model('EvaluationSample', evaluationSchema);

const auditSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['register', 'login', 'logout', 'verify', 'profile_reset'], required: true },
  detail: { type: String, maxlength: 160, default: '' }
}, { timestamps: true });
export const AuditEvent = model('AuditEvent', auditSchema);
