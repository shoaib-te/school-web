import 'dotenv/config'
import bcrypt from 'bcrypt'
import { connectDatabase, db } from '../config/prisma.js';
async function seedAdmin() {
  await connectDatabase()
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD

  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env.')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.')
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters long.')
  }

  try {
    const existingUser = await db.user.findUnique({ where: { email } })

    if (existingUser) {
      if (existingUser.role !== 'admin') {
        throw new Error('ADMIN_EMAIL is already used by a non-admin account.')
      }

      console.log(`Admin account ${email} already exists; no changes made.`)
      return
    }

    const passwordHash = await bcrypt.hash(password, 12)
    await db.user.create({
      data: {
        email,
        fullName: 'School Administrator',
        passwordHash,
        role: 'admin',
      },
    })

    console.log(`Admin account ${email} created successfully.`)
  } finally {
    await db.$disconnect()
  }
}

seedAdmin().catch((error: unknown) => {
  console.error('Admin seed failed:', error)
  process.exitCode = 1
})
