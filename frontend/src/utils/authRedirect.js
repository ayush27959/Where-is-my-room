export const getAuthRedirectPath = (requestedPath, role) => {
  if (role === "admin") return "/admin";
  if (typeof requestedPath !== "string") return "/app";

  try {
    const destination = new URL(requestedPath, window.location.origin);
    if (destination.origin === window.location.origin) {
      return `${destination.pathname}${destination.search}${destination.hash}`;
    }
  } catch {
    return "/app";
  }

  return "/app";
};
