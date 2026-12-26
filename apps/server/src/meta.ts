import { paraIso } from "@anota/shared";
import { Hono } from "hono";
import { agoraMs, type Env } from "./http";

export const SCHEMA_VERSAO = 7;

export const rotasMeta: Hono<Env> = new Hono<Env>();

rotasMeta.get("/", (c) => c.json({ schema: SCHEMA_VERSAO, agora: paraIso(agoraMs()) }));
