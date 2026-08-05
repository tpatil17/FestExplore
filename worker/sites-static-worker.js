const PLACEHOLDER_ORIGIN = "https://dynamic-rendezvous.invalid";

function assetRequest(request, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  url.search = "";
  return new Request(url, request);
}

async function fetchAsset(request, env) {
  const url = new URL(request.url);
  const pathname = url.pathname === "/"
    ? "/index.html"
    : url.pathname.endsWith("/")
      ? `${url.pathname}index.html`
      : url.pathname;
  let response = await env.ASSETS.fetch(assetRequest(request, pathname));

  if (response.status === 404 && !pathname.split("/").pop()?.includes(".")) {
    response = await env.ASSETS.fetch(assetRequest(request, "/index.html"));
  }
  return response;
}

const worker = {
  async fetch(request, env) {
    const response = await fetchAsset(request, env);
    const headers = new Headers(response.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

    if ((headers.get("content-type") ?? "").startsWith("text/html")) {
      const origin = new URL(request.url).origin;
      const html = (await response.text()).replaceAll(PLACEHOLDER_ORIGIN, origin);
      headers.delete("content-length");
      return new Response(html, { status: response.status, statusText: response.statusText, headers });
    }
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};

export default worker;
