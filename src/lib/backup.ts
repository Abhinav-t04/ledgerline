import { z } from "zod";
import type { Tx } from "./types";

/** Local backup file: everything the app stores, in one JSON file the user keeps. Validated strictly on restore. */
const txSchema = z.object({
  id: z.string().min(1).max(200),
  timestamp: z.string().refine((s) => !Number.isNaN(Date.parse(s)), "bad timestamp"),
  type: z.enum(["buy", "sell", "income", "transfer_in", "transfer_out"]),
  asset: z.string().regex(/^[A-Z0-9]{1,12}$/),
  amount: z.number().finite().positive(),
  priceUsd: z.number().finite().nonnegative().optional(),
  feeUsd: z.number().finite().nonnegative(),
  source: z.enum(["coinbase", "binance", "generic", "wallet", "sample"]),
  note: z.string().max(500).optional(),
  ref: z.string().max(200).optional(),
  batchId: z.string().max(200).optional(),
  priceSource: z.literal("filled").optional(),
});
const batchSchema = z.object({
  id: z.string().min(1).max(200),
  label: z.string().max(200),
  source: z.enum(["coinbase", "binance", "generic", "wallet", "sample"]),
  createdAt: z.string(),
  count: z.number().int().nonnegative(),
});
const settingsSchema = z.object({
  method: z.enum(["fifo", "lifo", "hifo", "avg"]),
  region: z.enum(["standard", "india"]),
  currency: z.enum(["USD", "INR"]),
  autoLockMinutes: z.number().int().min(0).max(1440),
});
export const backupSchema = z.object({
  app: z.literal("ledgerline"),
  version: z.literal(1),
  exportedAt: z.string(),
  settings: settingsSchema,
  batches: z.array(batchSchema).max(5000),
  txs: z.array(txSchema).max(200_000),
});
export type Backup = z.infer<typeof backupSchema>;

export const MAX_BACKUP_BYTES = 40 * 1024 * 1024;

export function makeBackup(txs: Tx[], batches: Backup["batches"], settings: Backup["settings"], now = new Date()): string {
  const b: Backup = { app: "ledgerline", version: 1, exportedAt: now.toISOString(), settings, batches, txs };
  return JSON.stringify(b, null, 2);
}

export function parseBackup(text: string): { ok: true; data: Backup } | { ok: false; error: string } {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: "That file is too large to be a Ledgerline backup." };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }
  const r = backupSchema.safeParse(json);
  if (!r.success) {
    const i = r.error.issues[0];
    return { ok: false, error: `Not a Ledgerline backup (${i?.path.join(".") || "file"}: ${i?.message ?? "invalid"}).` };
  }
  return { ok: true, data: r.data };
}
