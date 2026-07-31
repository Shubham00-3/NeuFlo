type Level = "debug" | "info" | "warn" | "error";

const PREFIX = "[neoflo]";

function log(level: Level, msg: string, data?: unknown): void {
  const line = `${PREFIX} ${msg}`;
  if (data !== undefined) {
    // eslint-disable-next-line no-console
    console[level](line, data);
  } else {
    // eslint-disable-next-line no-console
    console[level](line);
  }
}

export const logger = {
  debug: (msg: string, data?: unknown) => log("debug", msg, data),
  info: (msg: string, data?: unknown) => log("info", msg, data),
  warn: (msg: string, data?: unknown) => log("warn", msg, data),
  error: (msg: string, data?: unknown) => log("error", msg, data),
};
