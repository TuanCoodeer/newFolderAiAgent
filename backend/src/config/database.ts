import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

const isSSLRequired =
  process.env.DB_SSL === 'true' ||
  (process.env.DB_HOST && process.env.DB_HOST.includes('supabase')) ||
  (process.env.DATABASE_URL && process.env.DATABASE_URL.includes('supabase')) ||
  Boolean(process.env.VERCEL);

const dialectOptions = isSSLRequired
  ? {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    }
  : {};

import pg from 'pg';

export const sequelize = process.env.DATABASE_URL
  ? new Sequelize(process.env.DATABASE_URL, {
      dialect: 'postgres',
      dialectModule: pg,
      dialectOptions,
      pool: {
        min: parseInt(process.env.DB_POOL_MIN || '0'),
        max: parseInt(process.env.DB_POOL_MAX || '5'),
        acquire: 30000,
        idle: 10000,
      },
      logging: process.env.NODE_ENV === 'development' ? console.log : false,
      define: {
        timestamps: true,
        underscored: true,
      },
    })
  : new Sequelize(
      process.env.DB_NAME || 'quiz_system_db',
      process.env.DB_USER || 'postgres',
      process.env.DB_PASSWORD || 'postgres',
      {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432'),
        dialect: 'postgres',
        dialectModule: pg,
        dialectOptions,
        pool: {
          min: parseInt(process.env.DB_POOL_MIN || '0'),
          max: parseInt(process.env.DB_POOL_MAX || '10'),
          acquire: 30000,
          idle: 10000,
        },
        logging: process.env.NODE_ENV === 'development' ? console.log : false,
        define: {
          timestamps: true,
          underscored: true,
        },
      }
    );
