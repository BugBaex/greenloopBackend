/*
  Usage:
    npm run create-user           -> creates default user user@gmail.com password
    npm run create-user:custom email@example.com mypassword Name(optional)
*/
require('dotenv').config();
const mongoose = require('mongoose');
const connectDatabase = require('../db/connect');
const User = require('../models/user');

(async () => {
  try {
    const [, , emailArg, passArg, nameArg] = process.argv;
    const email = emailArg || 'user@gmail.com';
    const password = passArg || 'password';
    const name = nameArg || 'User';

    if (!process.env.MONGO_URI) {
      console.error('MONGO_URI not set in environment');
      process.exit(1);
    }

    await connectDatabase(process.env.MONGO_URI);

    let existing = await User.findOne({ email });
    if (existing) {
      if (existing.role !== 'user') {
        existing.role = 'user';
        await existing.save();
        console.log(`Existing account upgraded/downgraded to user: ${email}`);
      } else {
        console.log(`User already exists: ${email}`);
      }
      process.exit(0);
    }

    await User.create({ name, email, password, role: 'user' });
    console.log(`User created: ${email} / ${password}`);
    process.exit(0);
  } catch (err) {
    console.error('Failed to create user:', err);
    process.exit(1);
  }
})();
