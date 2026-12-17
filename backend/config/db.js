
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(backendRoot, '.env') });

const dbHost = process.env.DB_HOST || 'localhost';
const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(dbHost.toLowerCase());
const useSsl =
    process.env.DB_SSL !== undefined ? process.env.DB_SSL === 'true' : !isLocalHost;

const caPath = process.env.DB_CA_PATH
    ? path.resolve(backendRoot, process.env.DB_CA_PATH)
    : path.join(backendRoot, 'certs', 'ca.pem');

const sslConfig = !useSsl
    ? undefined
    : fs.existsSync(caPath)
    ? { ca: fs.readFileSync(caPath, 'utf8') }
    : { rejectUnauthorized: true };

const db = mysql.createPool({
    host: dbHost,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || (isLocalHost ? 3306 : 4000),

    ...(sslConfig ? { ssl: sslConfig } : {}),

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000
});

export const connectDB = async () => {
    try {
        const connection = await db.getConnection();

        console.log(
            `[DB] Connected to ${isLocalHost ? 'local MySQL' : 'TiDB Cloud'} "${process.env.DB_NAME}"`
        );

        connection.release();
    } catch (error) {
        console.error('[DB] Database connection failed:', error.message);
        if (error.code === 'ENOTFOUND') {
            console.error(
                `[DB] Cannot resolve host "${dbHost}". Check your internet/DNS connection, or switch DB_HOST to 127.0.0.1 in backend/.env to use local MySQL.`
            );
        }
        throw error;
    }
};

export default db;
