import helmet from "helmet";

export function securityHeadersMiddleware() {
  return helmet({
    frameguard: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'", "https://generativelanguage.googleapis.com"],
        frameAncestors: [
          "'self'",
          "https://aistudio.google.com",
          "https://*.google.com",
        ],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
      },
    },
  });
}
