/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {},
  serverExternalPackages: ["sanitize-html"],
  webpack: (config, { dev, nextRuntime }) => {
    // Edge (middleware, edge routes) forbids eval(). Next dev uses EvalSourceMapDevToolPlugin
    // which wraps modules in eval(); removing it fixes "Code generation from strings disallowed".
    if (dev && nextRuntime === "edge" && Array.isArray(config.plugins)) {
      config.plugins = config.plugins.filter((plugin) => {
        if (!plugin || typeof plugin !== "object") return true;
        return plugin.constructor?.name !== "EvalSourceMapDevToolPlugin";
      });
    }
    return config;
  },
};

export default nextConfig;
