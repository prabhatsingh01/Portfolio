import { Sequelize, DataTypes } from 'sequelize';
import pg from 'pg';
import { config } from './config.js';
import { resources } from './schema.js';

const dialectOptions = config.databaseSsl ? { ssl: { require: true, rejectUnauthorized: !config.databaseSslNoVerify } } : {};

export const sequelize = new Sequelize(config.databaseUrl, {
  dialect: 'postgres', logging: false,
  // Imported explicitly so that Vercel includes the driver in the deployed function.
  dialectModule: pg,
  dialectOptions: { ...dialectOptions, connectionTimeoutMillis: 10000, statement_timeout: 20000 },
  // Hosted databases drop idle connections; a small pool that lets them go avoids using dead ones.
  pool: { max: 5, min: 0, idle: 10000, acquire: 30000 },
  retry: { max: 3 },
});

const columnType = (type) => ({
  number: DataTypes.INTEGER, boolean: DataTypes.BOOLEAN, list: DataTypes.JSONB, images: DataTypes.JSONB,
}[type] || DataTypes.TEXT);

export const models = {};
for (const [name, def] of Object.entries(resources)) {
  const attrs = {};
  for (const field of def.fields) {
    attrs[field.name] = { type: columnType(field.type) };
    if (field.name === 'slug') attrs[field.name].unique = true;
    const fallback = field.default ?? (['list', 'images'].includes(field.type) ? [] : field.type === 'boolean' ? false : field.type === 'number' ? 0 : '');
    attrs[field.name].defaultValue = fallback;
  }
  models[name] = sequelize.define(name, attrs, { tableName: name });
}

export const Setting = sequelize.define('setting', {
  key: { type: DataTypes.STRING, primaryKey: true },
  value: { type: DataTypes.JSONB, allowNull: false },
});

export const Admin = sequelize.define('admin', {
  email: { type: DataTypes.STRING, unique: true, allowNull: false },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  // Raising this signs out every existing session.
  tokenVersion: { type: DataTypes.INTEGER, defaultValue: 0 },
  failedLogins: { type: DataTypes.INTEGER, defaultValue: 0 },
  lockedUntil: DataTypes.DATE,
  resetHash: DataTypes.STRING,
  resetExpires: DataTypes.DATE,
});

export const Message = sequelize.define('message', {
  name: DataTypes.STRING,
  email: DataTypes.STRING,
  subject: DataTypes.STRING,
  message: DataTypes.TEXT,
  read: { type: DataTypes.BOOLEAN, defaultValue: false },
  replyStatus: { type: DataTypes.STRING, defaultValue: 'pending' },
  emailStatus: { type: DataTypes.STRING, defaultValue: 'not_configured' },
});

// Uploaded images and PDFs are kept in the database, so they survive redeploys on any host.
export const Upload = sequelize.define('upload', {
  name: { type: DataTypes.STRING, primaryKey: true },
  type: { type: DataTypes.STRING, allowNull: false },
  data: { type: DataTypes.BLOB, allowNull: false },
});

export const Repo = sequelize.define('repo', {
  id: { type: DataTypes.BIGINT, primaryKey: true },
  name: DataTypes.STRING,
  description: DataTypes.TEXT,
  language: DataTypes.STRING,
  url: DataTypes.STRING,
  homepage: DataTypes.STRING,
  stars: DataTypes.INTEGER,
  forks: DataTypes.INTEGER,
  pushedAt: DataTypes.DATE,
  selected: { type: DataTypes.BOOLEAN, defaultValue: false },
});

async function ensureDatabase() {
  const url = new URL(config.databaseUrl);
  const name = decodeURIComponent(url.pathname.slice(1));
  const probe = new pg.Client({ connectionString: config.databaseUrl, ...dialectOptions });
  try {
    await probe.connect();
    await probe.end();
  } catch (error) {
    if (error.code !== '3D000') throw error; // only "database does not exist" is recoverable
    url.pathname = '/postgres';
    const admin = new pg.Client({ connectionString: url.toString(), ...dialectOptions });
    await admin.connect();
    await admin.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
    await admin.end();
  }
}

export async function initDatabase() {
  await ensureDatabase();
  // Creates missing tables and columns only; never drops or rewrites existing data.
  await sequelize.sync();
  const query = sequelize.getQueryInterface();
  for (const model of Object.values(sequelize.models)) {
    const columns = await query.describeTable(model.getTableName());
    for (const [name, attribute] of Object.entries(model.getAttributes())) {
      const column = attribute.field || name;
      if (!columns[column]) await query.addColumn(model.getTableName(), column, { type: attribute.type, defaultValue: attribute.defaultValue });
    }
  }
}
