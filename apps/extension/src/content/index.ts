/**
 * Content script bootstrap (skeleton).
 * DOM signals and sensitive-rect scanner land in later feature branches.
 */
import { logger } from "../lib/logger";

logger.debug("content script loaded", { href: location.href });

export {};
