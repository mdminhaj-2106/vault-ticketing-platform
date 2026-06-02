import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow HMR WebSocket connections from LAN devices (e.g., mobile testing via 192.168.x.x)
  allowedDevOrigins: [
    "192.168.31.137",
    "192.168.31.0/24",
  ],
};

export default nextConfig;
