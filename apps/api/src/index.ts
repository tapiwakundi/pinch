import "./load-env.js";
import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";
import { cookbooksRouter } from "./routes/cookbooks.js";
import { groceriesRouter } from "./routes/groceries.js";
import { mealPlanRouter } from "./routes/meal-plan.js";
import { recipesRouter } from "./routes/recipes.js";
import "./types.js";

const app = express();
const port = Number(process.env.PORT) || 3001;
const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";

app.use(
  cors({
    origin: webOrigin,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
    credentials: true,
  }),
);

app.all(/^\/api\/auth\/.*/, toNodeHandler(auth));

app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/recipes", recipesRouter);
app.use("/api/cookbooks", cookbooksRouter);
app.use("/api/groceries", groceriesRouter);
app.use("/api/meal-plan", mealPlanRouter);

app.listen(port, "0.0.0.0", () => {
  const dbHost = process.env.DATABASE_URL
    ? new URL(process.env.DATABASE_URL).hostname
    : "missing";
  console.log(`Pinch API listening on http://localhost:${port}`);
  console.log(`Database host: ${dbHost}`);
});
