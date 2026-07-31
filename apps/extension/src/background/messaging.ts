import { logger } from "../lib/logger";
import type { PortMessage } from "../lib/messaging";

type DomHandler = (msg: PortMessage, port: chrome.runtime.Port) => void;

const handlers: DomHandler[] = [];

export function onDomMessage(handler: DomHandler): void {
  handlers.push(handler);
}

export function installPortListeners(): void {
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== "neoflo-content" && port.name !== "neoflo-ui") return;
    logger.debug("port connected", { name: port.name });
    port.onMessage.addListener((msg: PortMessage) => {
      for (const h of handlers) h(msg, port);
    });
  });
}
