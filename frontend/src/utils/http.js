import axios from "axios";

const configuredBaseURL = import.meta.env.VITE_BASE_URL;
const apiURL = configuredBaseURL ? new URL(configuredBaseURL) : null;
const loopbackHosts = new Set(["localhost", "127.0.0.1", "::1"]);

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

export const resolveMediaUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return "";

  try {
    const baseOrigin = apiURL?.origin || window.location.origin;
    const mediaUrl = new URL(value, baseOrigin);
    if (apiURL && loopbackHosts.has(mediaUrl.hostname.toLowerCase())) {
      return new URL(`${mediaUrl.pathname}${mediaUrl.search}${mediaUrl.hash}`, apiURL.origin).toString();
    }
    return mediaUrl.toString();
  } catch {
    return value;
  }
};

export default http;