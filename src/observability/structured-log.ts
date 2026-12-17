import { hostname } from 'node:os';

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

/** Same top-level keys as Meal Planner's Winston NDJSON format. */
export function structuredLog(
  level: LogLevel,
  context: string,
  msg: string,
  fields: Record<string, unknown> = {},
): void {
  const entry = {
    level,
    time: new Date().toISOString(),
    pid: process.pid,
    hostname: hostname(),
    context,
    ...fields,
    msg,
  };
  const line = JSON.stringify(entry, (_key, value: unknown) => (typeof value === 'bigint' ? value.toString() : value));
  if (level === 'error') process.stderr.write(`${line}\n`);
  else process.stdout.write(`${line}\n`);
}
