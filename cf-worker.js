// Cloudflare Worker pro wildero.cz:
// statické soubory obsluhuje Cloudflare přímo, sem dorazí jen adresy končící "/",
// kterým vrátíme index.html (adresy jako /onas.html zůstávají beze změny).
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/")) {
      url.pathname += "index.html";
      return env.ASSETS.fetch(new Request(url, request));
    }
    return env.ASSETS.fetch(request);
  },
};
