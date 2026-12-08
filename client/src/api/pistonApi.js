import axios from "axios";
const envPistonUrl = import.meta.env.VITE_PISTON_API_URL;
const pistonBaseUrl = envPistonUrl && !envPistonUrl.includes("localhost")
    ? envPistonUrl
    : `${window.location.protocol}//${window.location.hostname}:3000/api/v2`;
const instance = axios.create({
    baseURL: pistonBaseUrl,
    headers: {
        "Content-Type": "application/json",
    },
});
export default instance;
