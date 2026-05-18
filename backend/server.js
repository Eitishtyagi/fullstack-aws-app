const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const { S3Client, PutObjectCommand, GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// PostgreSQL (RDS) connection pool
const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// S3 client (uses IAM role in ECS — no hardcoded keys needed)
const s3 = new S3Client({ region: process.env.AWS_REGION || "ap-south-1" });

// ─── Health Check ───────────────────────────────────────────────
app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "healthy", db: "connected", timestamp: new Date() });
  } catch (err) {
    res.status(503).json({ status: "unhealthy", error: err.message });
  }
});

// ─── Items API (CRUD with RDS) ───────────────────────────────────
app.get("/api/items", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM items ORDER BY created_at DESC LIMIT 50");
    res.json(result.rows);
  } catch (err) {
    console.error("DB error:", err.message);
    res.status(500).json({ error: "Database error" });
  }
});

app.post("/api/items", async (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: "name is required" });

  try {
    const result = await pool.query(
      "INSERT INTO items (name, description) VALUES ($1, $2) RETURNING *",
      [name, description]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("DB error:", err.message);
    res.status(500).json({ error: "Database error" });
  }
});

// ─── S3 Upload (presigned URL) ───────────────────────────────────
app.post("/api/upload-url", async (req, res) => {
  const { filename, contentType } = req.body;
  if (!filename) return res.status(400).json({ error: "filename is required" });

  const key = `uploads/${Date.now()}-${filename}`;
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: key,
    ContentType: contentType || "application/octet-stream",
  });

  try {
    const url = await getSignedUrl(s3, command, { expiresIn: 3600 });
    res.json({ uploadUrl: url, key });
  } catch (err) {
    console.error("S3 error:", err.message);
    res.status(500).json({ error: "Could not generate upload URL" });
  }
});

// ─── Start Server ────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
});
