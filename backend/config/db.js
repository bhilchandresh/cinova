
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

export const connectDB = async () => {
    try {
        const connection = await db.getConnection();

        console.log(`[DB] Connected to MySQL "${process.env.DB_NAME}"`);

        connection.release();
    } catch (error) {
        console.error('[DB] MySQL connection failed:', error.message);
        throw error;
    }
};

export default db;
