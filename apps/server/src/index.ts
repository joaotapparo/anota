import { Hono } from "hono";

const app = new Hono();

app.get("/", c => c.text("anota"));

export default app;
