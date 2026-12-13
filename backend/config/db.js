
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 4000,

    // TiDB Cloud SSL configuration
    ssl: {
        ca: fs.readFileSync(
            path.resolve(process.env.DB_CA_PATH),
            'utf8'
        )
    },

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

export const connectDB = async () => {
    try {
        const connection = await db.getConnection();

        console.log(`[DB] Connected to TiDB Cloud "${process.env.DB_NAME}"`);

        connection.release();
    } catch (error) {
        console.error('[DB] Database connection failed:', error.message);
        throw error;
    }
};

export default db;
