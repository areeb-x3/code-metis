import react from "@vitejs/plugin-react"
import { fileURLToPath, URL } from "url"
import { defineConfig, loadEnv } from "vite"

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "")
    return {
        plugins: [react()],
        build: {
            chunkSizeWarningLimit: 1600,
            rollupOptions: {
                output: {
                    manualChunks(id) {
                        if (id.includes("node_modules")) {
                            return id
                                .toString()
                                .split("node_modules/")[1]
                                .split("/")[0]
                                .toString()
                        }
                    },
                },
            },
        },
        resolve: {
            alias: [
                {
                    find: "@",
                    replacement: fileURLToPath(
                        new URL("./src", import.meta.url)
                    ),
                },
            ],
        },
        preview: {
            host: env.VITE_HOST || "0.0.0.0",
            port: Number(env.VITE_PORT) || 5173,
        },
        server: {
            host: env.VITE_HOST || "0.0.0.0",
            port: Number(env.VITE_PORT) || 5173,
            open: true,
        },
    }
})
