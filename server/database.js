import mongoose, { Schema } from 'mongoose';

export const roles = ['VIEWER', 'OPERATOR', 'ADMINISTRATOR', 'AUDITOR'];

const user = new Schema({
  username: { type: String, required: true, unique: true },
  role: { type: String, enum: roles, required: true },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true, versionKey: false });

const session = new Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });

export const User = mongoose.model('User', user);
export const Session = mongoose.model('Session', session);

export async function connectDatabase(uri) {
  mongoose.set('bufferCommands', false);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([User.init(), Session.init()]);
}
