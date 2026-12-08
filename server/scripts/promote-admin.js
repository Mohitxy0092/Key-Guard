import 'dotenv/config';
import mongoose from 'mongoose';
import { User } from '../src/models/index.js';

const email = process.argv[2]?.toLowerCase();
if (!email) { console.error('Usage: npm run admin -w server -- user@example.com'); process.exit(1); }
await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/keyguard');
const user = await User.findOneAndUpdate({ email }, { $set: { role: 'admin' } }, { new: true });
console.log(user ? `${user.email} is now an administrator.` : 'No user found; register the account first.');
await mongoose.disconnect();
