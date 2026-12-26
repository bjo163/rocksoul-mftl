function toSearchParams(query) {
  const params = new URLSearchParams();
  if (!query || typeof query !== "object") return params;
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, String(item));
    } else if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  return params;
}

export function registerAddonRoutes(app, routeList) {
  for (const route of routeList) {
    app.route({
      method: route.method,
      url: route.path,
      handler: async (request, reply) => {
        const frame = {
          req: request,
          res: reply,
          params: request.params ?? {},
          query: toSearchParams(request.query),
          body: request.body ?? {},
          send(status, body) {
            return reply.code(status).send(body);
          },
        };
        return route.handler(frame);
      },
    });
  }
}
