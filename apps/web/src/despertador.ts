let espera: ReturnType<typeof setTimeout> | undefined;

self.addEventListener("message", (e: MessageEvent<number | null>) => {
  clearTimeout(espera);
  if (e.data !== null) espera = setTimeout(() => self.postMessage(null), Math.max(0, e.data));
});
