import http from "node:http";

// Local development only: injects trusted SSO headers like a real proxy would.
// Bind stays on loopback; never expose this process outside a developer machine.
const target = new URL(process.env.MFTL_DEV_PROXY_TARGET || "http://127.0.0.1:8787");
const token = process.env.MFTL_SSO_PROXY_TOKEN || "dev-proxy-token";
const identity = process.env.MFTL_DEV_SSO_USER || "dev-admin@example.com";
const groups = process.env.MFTL_DEV_SSO_GROUPS || "mftl-admins";
const port = Number(process.env.MFTL_DEV_PROXY_PORT || 8788);

const server = http.createServer((request, response) => {
  const headers = {
    ...request.headers,
    "x-mftl-proxy-token": token,
    "x-mftl-auth-user": identity,
    "x-mftl-auth-email": identity,
    "x-mftl-auth-groups": groups,
    host: `${target.hostname}:${target.port}`,
  };
  const proxyRequest = http.request(
    { hostname: target.hostname, port: target.port, path: request.url, method: request.method, headers },
    (proxyResponse) => {
      response.writeHead(proxyResponse.statusCode ?? 502, proxyResponse.headers);
      proxyResponse.pipe(response);
    }
  );
  proxyRequest.on("error", (error) => {
    if (!response.headersSent) response.writeHead(502, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: "proxy_error", message: error.message }));
  });
  request.pipe(proxyRequest);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`DEV SSO proxy on http://127.0.0.1:${port} -> ${target.origin} (local only, identity ${identity}, groups ${groups})`);
});
