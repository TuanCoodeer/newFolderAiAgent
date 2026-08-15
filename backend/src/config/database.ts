import pg from 'pg';

const connectionUri =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL;

const isSSLRequired =
  process.env.DB_SSL === 'true' ||
  (process.env.DB_HOST && process.env.DB_HOST.includes('supabase')) ||
  (connectionUri && connectionUri.includes('supabase')) ||
  Boolean(process.env.VERCEL);

const dialectOptions = isSSLRequired
  ? {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    }
  : {};

export const sequelize = connectionUri
  ? new Sequelize(connectionUri, {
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
      process.env.DB_NAME || 'postgres',
      process.env.DB_USER || 'postgres',
      process.env.DB_PASSWORD || '',
      {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432'),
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
      }
    );
