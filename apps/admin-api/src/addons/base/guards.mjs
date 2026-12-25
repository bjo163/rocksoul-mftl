export function identityOnly(ctx, handler) {
  return async (frame) => {
    const auth = await ctx.authenticate(frame.req);
    if (!auth.ok) return frame.send(auth.status, { error: auth.error });
    return handler(auth.actor, frame);
  };
}

export function withRoles(ctx, roles, handler) {
  return identityOnly(ctx, async (actor, frame) => {
    if (!roles.some((role) => actor.roles.includes(role))) {
      return frame.send(403, {
        error: "role_forbidden",
        message: "Your SSO role does not allow this operation.",
      });
    }
    return handler(actor, frame);
  });
}

export const requireRole = withRoles;

