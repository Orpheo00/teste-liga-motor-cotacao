import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O app é todo autenticado e lê o banco a cada pedido, então as páginas são
  // dinâmicas (modelo de cache anterior ao Cache Components).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
