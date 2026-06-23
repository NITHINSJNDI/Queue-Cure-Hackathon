import mysql from "mysql2/promise";
import { QueueState, Patient, ServedPatient, SpecialtyDoctor } from "./src/types";

interface DoctorConfig {
  nextTokenToIssue: number;
  avgConsultationTime: number;
  currentToken: number | null;
  currentPatient: ServedPatient | null;
  sessionStartedAt: string | null;
}

let pool: mysql.Pool | null = null;

function cleanEnvValue(val: string | undefined): string {
  if (!val) return "";
  let trimmed = val.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isValidURL(str: string): boolean {
  try {
    new URL(str);
    return true;
  } catch {
    return false;
  }
}

// Initialize MySQL Database
export async function initDB(): Promise<void> {
  const host = cleanEnvValue(process.env.MYSQL_HOST);
  const url = cleanEnvValue(process.env.MYSQL_URL);

  const useUrl = url && isValidURL(url);

  if (!host && !useUrl) {
    throw new Error(
      `Missing database configuration: A valid MYSQL_HOST or MYSQL_URL is required. (host='${host}', url='${url}')`
    );
  }

  try {
    console.log("Connecting to MySQL Database...");
    const config: mysql.PoolOptions = useUrl ? { uri: url } : {
      host,
      port: Number(cleanEnvValue(process.env.MYSQL_PORT) || "3306"),
      user: cleanEnvValue(process.env.MYSQL_USER),
      password: cleanEnvValue(process.env.MYSQL_PASSWORD),
      database: cleanEnvValue(process.env.MYSQL_DATABASE),
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 5000
    };

    pool = mysql.createPool(config);

    // Verify connection and set up schema
    const conn = await pool.getConnection();
    console.log("MySQL connection established successfully.");

    // Create Tables
    await conn.query(`
      CREATE TABLE IF NOT EXISTS queue_config (
        doctor VARCHAR(50) PRIMARY KEY,
        nextTokenToIssue INT DEFAULT 1,
        avgConsultationTime INT DEFAULT 10,
        currentToken INT DEFAULT NULL,
        currentPatient JSON DEFAULT NULL,
        sessionStartedAt VARCHAR(50) DEFAULT NULL
      ) Engine=InnoDB;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS global_config (
        keyword VARCHAR(50) PRIMARY KEY,
        nextTokenToIssue INT DEFAULT 1
      ) Engine=InnoDB;
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS patients (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        tokenNumber INT NOT NULL,
        addedAt VARCHAR(50) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'waiting',
        age INT DEFAULT NULL,
        weight INT DEFAULT NULL,
        problem TEXT DEFAULT NULL,
        doctor VARCHAR(50) NOT NULL,
        calledAt VARCHAR(50) DEFAULT NULL,
        completedAt VARCHAR(50) DEFAULT NULL,
        INDEX idx_doctor_status_token (doctor, status, tokenNumber)
      ) Engine=InnoDB;
    `);

    // Seed initial configs if not already present
    await conn.query(`
      INSERT INTO queue_config (doctor, nextTokenToIssue, avgConsultationTime, currentToken, currentPatient)
      VALUES 
        ('general', 1, 10, NULL, NULL),
        ('pulmonologist', 1, 10, NULL, NULL),
        ('ent', 1, 10, NULL, NULL)
      ON DUPLICATE KEY UPDATE doctor=doctor;
    `);

    await conn.query(`
      INSERT INTO global_config (keyword, nextTokenToIssue)
      VALUES ('global', 1)
      ON DUPLICATE KEY UPDATE keyword=keyword;
    `);

    // Add sessionStartedAt column if it doesn't exist (migration for existing DBs)
    try {
      await conn.query("ALTER TABLE queue_config ADD COLUMN sessionStartedAt VARCHAR(50) DEFAULT NULL");
      console.log("Migration: added sessionStartedAt column to queue_config.");
    } catch (e: any) {
      if (!e.message?.includes("Duplicate column")) {
        // Column already exists — safe to ignore
      }
    }

    conn.release();
    console.log("MySQL Database schema established, composite index validated, and seeds verified.");
  } catch (err: any) {
    console.error("MySQL connection or table schema creation failed:", err.message);
    throw err;
  }
}

// Fetch helper that assumes pool is initialized
function getPool(): mysql.Pool {
  if (!pool) {
    throw new Error("Database pool is not initialized. Call initDB() first.");
  }
  return pool;
}

// Retrieve complete QueueState from MySQL
export async function getQueueState(): Promise<QueueState & { dbMode: string }> {
  const currentPool = getPool();
  try {
    const doctors: SpecialtyDoctor[] = ["general", "pulmonologist", "ent"];
    const docConfigs: Record<SpecialtyDoctor, DoctorConfig> = {
      general: { nextTokenToIssue: 1, avgConsultationTime: 10, currentToken: null, currentPatient: null, sessionStartedAt: null },
      pulmonologist: { nextTokenToIssue: 1, avgConsultationTime: 10, currentToken: null, currentPatient: null, sessionStartedAt: null },
      ent: { nextTokenToIssue: 1, avgConsultationTime: 10, currentToken: null, currentPatient: null, sessionStartedAt: null }
    };

    // Fetch configs
    const [configRows] = await currentPool.query("SELECT * FROM queue_config") as any;
    for (const row of configRows) {
      const docId = row.doctor as SpecialtyDoctor;
      if (doctors.includes(docId)) {
        let currentPatient = null;
        if (row.currentPatient) {
          currentPatient = typeof row.currentPatient === "string" ? JSON.parse(row.currentPatient) : row.currentPatient;
        }
        docConfigs[docId] = {
          nextTokenToIssue: row.nextTokenToIssue,
          avgConsultationTime: row.avgConsultationTime,
          currentToken: row.currentToken,
          currentPatient: currentPatient,
          sessionStartedAt: row.sessionStartedAt || null
        };
      }
    }

    // Fetch global central counter
    const [globalRows] = await currentPool.query("SELECT nextTokenToIssue FROM global_config WHERE keyword = 'global'") as any;
    const globalNextTokenToIssue = globalRows[0]?.nextTokenToIssue || 1;

    // Fetch patient list
    const [patientRows] = await currentPool.query(`
      SELECT * FROM patients WHERE status IN ('waiting', 'serving')
      UNION ALL
      (SELECT * FROM patients WHERE status = 'discharged' ORDER BY completedAt DESC LIMIT 50)
    `) as any;

    const allDBPatients = patientRows.map((row: any) => ({
      id: row.id,
      name: row.name,
      tokenNumber: row.tokenNumber,
      addedAt: row.addedAt,
      status: row.status,
      age: row.age !== null ? row.age : undefined,
      weight: row.weight !== null ? row.weight : undefined,
      problem: row.problem || undefined,
      doctor: row.doctor as SpecialtyDoctor,
      calledAt: row.calledAt || undefined,
      completedAt: row.completedAt || undefined
    }));

    const buildDoctorTrack = (specialty: SpecialtyDoctor) => {
      const docPatients = allDBPatients.filter((p: any) => p.doctor === specialty);

      const patients: Patient[] = docPatients
        .filter((p: any) => p.status === "waiting")
        .sort((a: any, b: any) => a.tokenNumber - b.tokenNumber)
        .map((p: any) => ({
          id: p.id,
          name: p.name,
          tokenNumber: p.tokenNumber,
          addedAt: p.addedAt,
          age: p.age,
          weight: p.weight,
          problem: p.problem,
          doctor: specialty
        }));

      const sessionStart = docConfigs[specialty].sessionStartedAt;
      const history: ServedPatient[] = docPatients
        .filter((p: any) => p.status === "discharged" && p.calledAt && p.completedAt &&
          (!sessionStart || new Date(p.completedAt).getTime() >= new Date(sessionStart).getTime()))
        .sort((a: any, b: any) => {
          const aTime = a.completedAt ? new Date(a.completedAt).getTime() : 0;
          const bTime = b.completedAt ? new Date(b.completedAt).getTime() : 0;
          return bTime - aTime;
        })
        .map((p: any) => ({
          id: p.id,
          name: p.name,
          tokenNumber: p.tokenNumber,
          addedAt: p.addedAt,
          calledAt: p.calledAt!,
          completedAt: p.completedAt!,
          age: p.age,
          weight: p.weight,
          problem: p.problem,
          doctor: specialty
        }));

      history.reverse(); // Reverse for chronologically correct older-first logs display sequence

      const conf = docConfigs[specialty];
      return {
        patients,
        history,
        currentToken: conf.currentToken,
        currentPatient: conf.currentPatient,
        nextTokenToIssue: globalNextTokenToIssue,
        avgConsultationTime: conf.avgConsultationTime
      };
    };

    return {
      general: buildDoctorTrack("general"),
      pulmonologist: buildDoctorTrack("pulmonologist"),
      ent: buildDoctorTrack("ent"),
      dbMode: "mysql"
    };
  } catch (err) {
    console.error("Error retrieving queue state:", err);
    throw err;
  }
}

// Register a new patient
export async function registerPatient(
  name: string,
  doctor: SpecialtyDoctor,
  age?: number,
  weight?: number,
  problem?: string,
  avgConsultationTime?: number
): Promise<Patient> {
  const currentPool = getPool();
  const addedAt = new Date().toISOString();
  const connection = await currentPool.getConnection();

  try {
    await connection.beginTransaction();

    // Get & Lock central index counter row
    const [globalRows] = await connection.query(
      "SELECT nextTokenToIssue FROM global_config WHERE keyword = 'global' FOR UPDATE"
    ) as any;
    const tokenNumber = globalRows[0]?.nextTokenToIssue || 1;

    const id = Math.random().toString(36).substring(2, 11);

    // Insert patient
    await connection.query(
      "INSERT INTO patients (id, name, tokenNumber, addedAt, status, age, weight, problem, doctor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [id, name.trim(), tokenNumber, addedAt, "waiting", age || null, weight || null, problem || null, doctor]
    );

    // Update central & queue counters
    const nextToken = tokenNumber + 1;
    await connection.query(
      "UPDATE global_config SET nextTokenToIssue = ? WHERE keyword = 'global'",
      [nextToken]
    );

    await connection.query(
      "UPDATE queue_config SET nextTokenToIssue = ?",
      [nextToken]
    );

    if (avgConsultationTime !== undefined && avgConsultationTime > 0) {
      await connection.query(
        "UPDATE queue_config SET avgConsultationTime = ? WHERE doctor = ?",
        [avgConsultationTime, doctor]
      );
    }

    await connection.commit();

    return {
      id,
      name: name.trim(),
      tokenNumber,
      addedAt,
      age,
      weight,
      problem,
      doctor
    };
  } catch (err) {
    await connection.rollback();
    console.error("MySQL patient registration failed, rolled back:", err);
    throw err;
  } finally {
    connection.release();
  }
}

// Transition next waiting patient to active
export async function callNext(doctor: SpecialtyDoctor): Promise<void> {
  const currentPool = getPool();
  const completedAt = new Date().toISOString();
  const connection = await currentPool.getConnection();

  try {
    await connection.beginTransaction();

    // Retrieve doctor's config
    const [configRows] = await connection.query(
      "SELECT currentPatient FROM queue_config WHERE doctor = ? FOR UPDATE",
      [doctor]
    ) as any;
    const currentPatientBlob = configRows[0]?.currentPatient;

    // 1. Mark current completed
    if (currentPatientBlob) {
      const currentPatient = typeof currentPatientBlob === "string" ? JSON.parse(currentPatientBlob) : currentPatientBlob;
      if (currentPatient?.id) {
        await connection.query(
          "UPDATE patients SET status = 'discharged', completedAt = ? WHERE id = ?",
          [completedAt, currentPatient.id]
        );
      }
    }

    // 2. Fetch first waiting patient for this doctor
    const [waitingRows] = await connection.query(
      "SELECT * FROM patients WHERE status = 'waiting' AND doctor = ? ORDER BY tokenNumber ASC LIMIT 1 FOR UPDATE",
      [doctor]
    ) as any;

    let nextPatient: ServedPatient | null = null;
    let nextToken: number | null = null;

    if (waitingRows.length > 0) {
      const nextTarget = waitingRows[0];
      const calledAt = new Date().toISOString();

      await connection.query(
        "UPDATE patients SET status = 'serving', calledAt = ? WHERE id = ?",
        [calledAt, nextTarget.id]
      );

      nextPatient = {
        id: nextTarget.id,
        name: nextTarget.name,
        tokenNumber: nextTarget.tokenNumber,
        addedAt: nextTarget.addedAt,
        calledAt: calledAt,
        doctor: doctor
      };
      nextToken = nextTarget.tokenNumber;
    }

    // Update config
    await connection.query(
      "UPDATE queue_config SET currentPatient = ?, currentToken = ? WHERE doctor = ?",
      [nextPatient ? JSON.stringify(nextPatient) : null, nextToken, doctor]
    );

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    console.error("MySQL call next failed, rolled back:", err);
    throw err;
  } finally {
    connection.release();
  }
}

// Discharge current patient without pulling next
export async function dischargeCurrent(doctor: SpecialtyDoctor): Promise<void> {
  const currentPool = getPool();
  const completedAt = new Date().toISOString();
  const connection = await currentPool.getConnection();

  try {
    await connection.beginTransaction();

    const [configRows] = await connection.query(
      "SELECT currentPatient FROM queue_config WHERE doctor = ? FOR UPDATE",
      [doctor]
    ) as any;
    const currentPatientBlob = configRows[0]?.currentPatient;

    if (currentPatientBlob) {
      const currentPatient = typeof currentPatientBlob === "string" ? JSON.parse(currentPatientBlob) : currentPatientBlob;
      if (currentPatient?.id) {
        await connection.query(
          "UPDATE patients SET status = 'discharged', completedAt = ? WHERE id = ?",
          [completedAt, currentPatient.id]
        );
      }
    }

    await connection.query(
      "UPDATE queue_config SET currentPatient = NULL, currentToken = NULL WHERE doctor = ?",
      [doctor]
    );

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    console.error("MySQL discharge current error, rolled back:", err);
    throw err;
  } finally {
    connection.release();
  }
}

// Modify consultation timing
export async function setConsultationTime(doctor: SpecialtyDoctor, avgConsultationTime: number): Promise<void> {
  const currentPool = getPool();
  try {
    await currentPool.query(
      "UPDATE queue_config SET avgConsultationTime = ? WHERE doctor = ?",
      [avgConsultationTime, doctor]
    );
  } catch (err) {
    console.error("MySQL set consultation timing failed:", err);
    throw err;
  }
}

// Reset whole Doctor line back to fresh sequence
export async function resetQueue(doctor: SpecialtyDoctor): Promise<void> {
  const currentPool = getPool();
  const connection = await currentPool.getConnection();

  try {
    await connection.beginTransaction();

    const [configRows] = await connection.query(
      "SELECT avgConsultationTime FROM queue_config WHERE doctor = ?",
      [doctor]
    ) as any;
    const currentAvg = configRows[0]?.avgConsultationTime || 10;

    // Delete only active (waiting/serving) patients — discharged rows stay in DB forever
    await connection.query(
      "DELETE FROM patients WHERE status IN ('waiting', 'serving') AND doctor = ?",
      [doctor]
    );

    // Clean config options and stamp new session start time
    const sessionStartedAt = new Date().toISOString();
    await connection.query(
      "UPDATE queue_config SET nextTokenToIssue = 1, currentToken = NULL, currentPatient = NULL, avgConsultationTime = ?, sessionStartedAt = ? WHERE doctor = ?",
      [currentAvg, sessionStartedAt, doctor]
    );

    // Check remaining across all specialty tracks
    const [allActiveRows] = await connection.query(
      "SELECT COUNT(*) as count FROM patients WHERE status IN ('waiting', 'serving')"
    ) as any;
    const activeLeftCount = allActiveRows[0]?.count || 0;

    if (activeLeftCount === 0) {
      await connection.query(
        "UPDATE global_config SET nextTokenToIssue = 1 WHERE keyword = 'global'"
      );
    }

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    console.error("MySQL reset doctor track failed, rolled back:", err);
    throw err;
  } finally {
    connection.release();
  }
}
