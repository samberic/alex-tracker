import Fastify from 'fastify';
import cors from '@fastify/cors';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

const prisma = new PrismaClient();
const app = Fastify({ logger: true, bodyLimit: 10 * 1024 * 1024 });

await app.register(cors, { origin: true });

const TOKEN = process.env.API_TOKEN;
if (!TOKEN) throw new Error('API_TOKEN is required');

app.addHook('onRequest', async (req, reply) => {
  if (req.url === '/health') return;
  const auth = req.headers.authorization;
  if (auth !== `Bearer ${TOKEN}`) {
    reply.code(401).send({ error: 'unauthorized' });
  }
});

app.get('/health', async () => ({ ok: true }));

const PointSchema = z.object({
  t: z.number(),
  lat: z.number(),
  lng: z.number(),
  speed: z.number().nullable().optional(),
  acc: z.number().nullable().optional(),
});

const JourneyUpsertSchema = z.object({
  id: z.string().min(1),
  startedAt: z.string(),
  endedAt: z.string(),
  startLat: z.number(),
  startLng: z.number(),
  endLat: z.number(),
  endLng: z.number(),
  distanceM: z.number(),
  durationS: z.number().int(),
  maxSpeedKmh: z.number(),
  avgSpeedKmh: z.number(),
  isWork: z.boolean().optional().default(false),
  note: z.string().nullable().optional(),
  points: z.array(PointSchema),
});

app.put('/journeys/:id', async (req, reply) => {
  const id = (req.params as { id: string }).id;
  const parsed = JourneyUpsertSchema.safeParse({ ...(req.body as object), id });
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
  const j = parsed.data;
  const data = {
    startedAt: new Date(j.startedAt),
    endedAt: new Date(j.endedAt),
    startLat: j.startLat,
    startLng: j.startLng,
    endLat: j.endLat,
    endLng: j.endLng,
    distanceM: j.distanceM,
    durationS: j.durationS,
    maxSpeedKmh: j.maxSpeedKmh,
    avgSpeedKmh: j.avgSpeedKmh,
    isWork: j.isWork ?? false,
    note: j.note ?? null,
    points: j.points,
  };
  const saved = await prisma.journey.upsert({
    where: { id },
    create: { id, ...data },
    update: data,
  });
  return saved;
});

const PatchSchema = z.object({
  isWork: z.boolean().optional(),
  note: z.string().nullable().optional(),
});

app.patch('/journeys/:id', async (req, reply) => {
  const id = (req.params as { id: string }).id;
  const parsed = PatchSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
  try {
    return await prisma.journey.update({ where: { id }, data: parsed.data });
  } catch {
    return reply.code(404).send({ error: 'not found' });
  }
});

const RangeSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  workOnly: z.enum(['true', 'false']).optional(),
});

app.get('/journeys', async (req) => {
  const q = RangeSchema.parse(req.query);
  const where: Record<string, unknown> = {};
  if (q.from || q.to) {
    where.startedAt = {
      ...(q.from ? { gte: new Date(q.from) } : {}),
      ...(q.to ? { lte: new Date(q.to) } : {}),
    };
  }
  if (q.workOnly === 'true') where.isWork = true;
  return prisma.journey.findMany({ where, orderBy: { startedAt: 'desc' } });
});

app.get('/journeys/export.csv', async (req, reply) => {
  const q = RangeSchema.parse(req.query);
  const where: Record<string, unknown> = {};
  if (q.from || q.to) {
    where.startedAt = {
      ...(q.from ? { gte: new Date(q.from) } : {}),
      ...(q.to ? { lte: new Date(q.to) } : {}),
    };
  }
  if (q.workOnly === 'true') where.isWork = true;
  const rows = await prisma.journey.findMany({ where, orderBy: { startedAt: 'asc' } });
  const header = [
    'id', 'startedAt', 'endedAt', 'durationS', 'distanceKm',
    'avgSpeedKmh', 'maxSpeedKmh', 'isWork', 'note',
    'startLat', 'startLng', 'endLat', 'endLng',
  ].join(',');
  const escape = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((r) => [
    r.id,
    r.startedAt.toISOString(),
    r.endedAt.toISOString(),
    r.durationS,
    (r.distanceM / 1000).toFixed(3),
    r.avgSpeedKmh.toFixed(2),
    r.maxSpeedKmh.toFixed(2),
    r.isWork,
    r.note ?? '',
    r.startLat,
    r.startLng,
    r.endLat,
    r.endLng,
  ].map(escape).join(','));
  reply.header('content-type', 'text/csv');
  reply.header('content-disposition', 'attachment; filename="journeys.csv"');
  return [header, ...lines].join('\n');
});

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
