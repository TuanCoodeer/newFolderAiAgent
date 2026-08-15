import dotenv from 'dotenv';

dotenv.config();

export const jwtConfig = {
  accessSecret:
    process.env.JWT_ACCESS_SECRET ||
    process.env.JWT_SECRET ||
    'default_jwt_access_secret_key_minimum_32_characters_long_123',
  refreshSecret:
    process.env.JWT_REFRESH_SECRET ||
    process.env.JWT_SECRET ||
    'default_jwt_refresh_secret_key_minimum_32_characters_long_456',
  accessExpiry: process.env.JWT_ACCESS_EXPIRY || process.env.JWT_EXPIRES_IN || '1h',
  refreshExpiry: process.env.JWT_REFRESH_EXPIRY || '30d',
};
