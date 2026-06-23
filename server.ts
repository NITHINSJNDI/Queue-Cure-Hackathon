import express from "express";
import http from "http";
import path from "path";
import { Server as SocketIOServer } from "socket.io";
import { createServer as createViteServer } from "vite";
import { SpecialtyDoctor } from "./src/types";

// Load environment variables
import "dotenv/config";

// Modular Database Import
import {
  initDB,
  getQueueState,
  registerPatient,
  callNext,
  dischargeCurrent,
  setConsultationTime,
  resetQueue
} from "./db";

async function startServer() {
  // Initialize Database (real MySQL)
  await initDB();

  const app = express();
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  // Global parse middlewares
  app.use(express.json());

  // WebSocket Live Broadcasting Utility
  async function broadcastUpdate() {
    try {
      const state = await getQueueState();
      io.emit("queueUpdated", state);
    } catch (err) {
      console.error("Error broadcasting live websocket update:", err);
    }
  }

  // Socket.IO Connection Setup
  io.on("connection", async (socket) => {
    try {
      const state = await getQueueState();
      socket.emit("queueUpdated", state);
    } catch (err) {
      console.error("Error setting up connection initial socket states:", err);
    }

    socket.on("requestState", async () => {
      try {
        const state = await getQueueState();
        socket.emit("queueUpdated", state);
      } catch (err) {
        console.error("Error handling state request socket event:", err);
      }
    });
  });

  // Staff Authentication Middleware
  const authenticateStaff = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const staffApiKey = process.env.STAFF_API_KEY;
    const clientKey = req.headers["x-api-key"];

    if (!staffApiKey) {
      console.warn("[Auth Warning] STAFF_API_KEY is not defined in environment variables.");
      return res.status(401).json({ error: "Unauthorized. Server has not configured STAFF_API_KEY." });
    }

    if (!clientKey || clientKey !== staffApiKey) {
      return res.status(401).json({ error: "Unauthorized. Missing or invalid 'x-api-key' header." });
    }

    next();
  };

  // REST API Endpoints

  // GET /api/config - Public endpoint: exposes staff API key to the local frontend
  // Safe because this app runs on a local clinic network only
  app.get("/api/config", (req, res) => {
    res.json({ staffApiKey: process.env.STAFF_API_KEY || "" });
  });

  // GET /api/queue - Fetch active queue state (Public, Read-only)
  app.get("/api/queue", async (req, res) => {
    try {
      const state = await getQueueState();
      res.json(state);
    } catch (err) {
      console.error("Error reading queue status:", err);
      res.status(500).json({ error: "Failed to read database state" });
    }
  });

  // POST /api/patient - Register new incoming patient (Authenticated)
  app.post("/api/patient", authenticateStaff, async (req, res) => {
    const { name } = req.body;
    if (!name || typeof name !== "string" || name.trim() === "") {
      return res.status(400).json({ error: "Patient name is required" });
    }

    const doctor = (req.body.doctor && ["general", "pulmonologist", "ent"].includes(req.body.doctor))
      ? (req.body.doctor as SpecialtyDoctor)
      : "general";

    const ageVal = req.body.age !== undefined && req.body.age !== null && req.body.age !== "" ? Number(req.body.age) : undefined;
    const age = (ageVal !== undefined && !isNaN(ageVal)) ? ageVal : undefined;

    const weightVal = req.body.weight !== undefined && req.body.weight !== null && req.body.weight !== "" ? Number(req.body.weight) : undefined;
    const weight = (weightVal !== undefined && !isNaN(weightVal)) ? weightVal : undefined;

    const problem = typeof req.body.problem === "string" ? req.body.problem.trim() : "";

    const avgConsultationTimeVal = req.body.avgConsultationTime !== undefined && req.body.avgConsultationTime !== null && req.body.avgConsultationTime !== "" ? Number(req.body.avgConsultationTime) : undefined;
    const avgConsultationTime = (avgConsultationTimeVal !== undefined && !isNaN(avgConsultationTimeVal) && avgConsultationTimeVal > 0) ? avgConsultationTimeVal : undefined;

    try {
      const cleanPatient = await registerPatient(
        name.trim(),
        doctor,
        age,
        weight,
        problem,
        avgConsultationTime
      );

      await broadcastUpdate();

      const updatedState = await getQueueState();
      res.status(201).json({ patient: cleanPatient, state: updatedState });
    } catch (err) {
      console.error("Error register patient transaction:", err);
      res.status(500).json({ error: "Failed to save patient entry" });
    }
  });

  // POST /api/call-next - Progress active doctor's ticket to next waiting patient (Authenticated)
  app.post("/api/call-next", authenticateStaff, async (req, res) => {
    const doctor = (req.body.doctor && ["general", "pulmonologist", "ent"].includes(req.body.doctor))
      ? (req.body.doctor as SpecialtyDoctor)
      : "general";

    try {
      await callNext(doctor);
      await broadcastUpdate();

      const updatedState = await getQueueState();
      res.json(updatedState);
    } catch (err) {
      console.error("Error triggering call next operation:", err);
      res.status(500).json({ error: "Failed to transition next patient" });
    }
  });

  // POST /api/discharge-current - Marks current active patient as complete without calling next (Authenticated)
  app.post("/api/discharge-current", authenticateStaff, async (req, res) => {
    const doctor = (req.body.doctor && ["general", "pulmonologist", "ent"].includes(req.body.doctor))
      ? (req.body.doctor as SpecialtyDoctor)
      : "general";

    try {
      await dischargeCurrent(doctor);
      await broadcastUpdate();

      const updatedState = await getQueueState();
      res.json(updatedState);
    } catch (err) {
      console.error("Error discharging active patient:", err);
      res.status(500).json({ error: "Failed to discharge patient" });
    }
  });

  // POST /api/consultation-time - Configure speed minutes pace per patient (Authenticated)
  app.post("/api/consultation-time", authenticateStaff, async (req, res) => {
    const { avgConsultationTime } = req.body;
    const minutes = Number(avgConsultationTime);
    const doctor = (req.body.doctor && ["general", "pulmonologist", "ent"].includes(req.body.doctor))
      ? (req.body.doctor as SpecialtyDoctor)
      : "general";

    if (isNaN(minutes) || minutes <= 0) {
      return res.status(400).json({ error: "A valid positive consultation time is required" });
    }

    try {
      await setConsultationTime(doctor, minutes);
      await broadcastUpdate();

      const updatedState = await getQueueState();
      res.json(updatedState);
    } catch (err) {
      console.error("Error updating timing pace:", err);
      res.status(500).json({ error: "Failed to set consultation speed" });
    }
  });

  // POST /api/reset - Erase logs and active tokens back to clean slate (Authenticated)
  app.post("/api/reset", authenticateStaff, async (req, res) => {
    const doctor = (req.body.doctor && ["general", "pulmonologist", "ent"].includes(req.body.doctor))
      ? (req.body.doctor as SpecialtyDoctor)
      : "general";

    try {
      await resetQueue(doctor);
      await broadcastUpdate();

      const updatedState = await getQueueState();
      res.json(updatedState);
    } catch (err) {
      console.error("Error purging doctor queue line:", err);
      res.status(500).json({ error: "Failed to clean and reset database" });
    }
  });

  // Serve static UI assets or mount Vite dev middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Clinic Dashboard server fully initiated at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Server execution crashed:", err);
});
