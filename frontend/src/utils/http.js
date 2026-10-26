import axios from "axios";

const configuredBaseURL = import.meta.env.VITE_BASE_URL;
const apiURL = configuredBaseURL ? new URL(configuredBaseURL) : null;
const loopbackHosts = new Set(["localhost", "127.0.0.1"]);

if (
  apiURL &&
  typeof window !== "undefined" &&
  loopbackHosts.has(apiURL.hostname) &&
  loopbackHosts.has(window.location.hostname)
) {
  apiURL.hostname = window.location.hostname;
}

const http = axios.create({
  baseURL: apiURL?.toString(),
  withCredentials: true,
});

export default http;