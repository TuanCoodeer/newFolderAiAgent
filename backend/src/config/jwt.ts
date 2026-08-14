import dotenv from 'dotenv';

dotenv.config();

export const jwtConfig = {
  accessSecret: process.env.JWT_ACCESS_SECRET || 'access_secret',
  refreshSecret: process.env.JWT_REFRESH_SECRET || 'refresh_secret',
  accessExpiry: process.env.JWT_ACCESS_EXPIRY || '1h',
  refreshExpiry: process.env.JWT_REFRESH_EXPIRY || '30d',
};
