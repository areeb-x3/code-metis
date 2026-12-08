import express from "express"
import { execFile, spawn } from "child_process"
import fs from "fs/promises"
import os from "os"
import path from "path"
import crypto from "crypto"

const router = express.Router()

const RUNTIME_CANDIDATES = [
	{
		language: "javascript",
		aliases: ["js", "node", "mjs", "cjs"],
		command: "node",
		versionArgs: ["-v"],
		ext: ".js",
		run: (filePath) => ({ cmd: "node", args: [filePath] }),
	},
	{
		language: "python",
		aliases: ["py", "py3", "python3"],
		command: process.platform === "win32" ? "python" : "python3",
		versionArgs: ["--version"],
		ext: ".py",
		run: (filePath) => ({
			cmd: process.platform === "win32" ? "python" : "python3",
			args: [filePath],
		}),
	},
	{
		language: "c",
		aliases: ["c"],
		command: "gcc",
		versionArgs: ["--version"],
		ext: ".c",
		compile: (filePath, outPath) => ({
			cmd: "gcc",
			args: [filePath, "-o", outPath],
		}),
		run: (_filePath, outPath) => ({ cmd: outPath, args: [] }),
	},
	{
		language: "c++",
		aliases: ["cpp", "cc", "cxx", "g++"],
		command: "g++",
		versionArgs: ["--version"],
		ext: ".cpp",
		compile: (filePath, outPath) => ({
			cmd: "g++",
			args: [filePath, "-o", outPath],
		}),
		run: (_filePath, outPath) => ({ cmd: outPath, args: [] }),
	},
]

function detectCommandVersion(cmd, args) {
	return new Promise((resolve) => {
		execFile(cmd, args, { timeout: 3000 }, (err, stdout, stderr) => {
			if (err) return resolve(null)
			const raw = (stdout || stderr || "").trim().split(/\r?\n/)[0] || ""
			const match = raw.match(/\d+\.\d+(\.\d+)?/)
			resolve(match ? match[0] : raw || "local")
		})
	})
}

let cachedRuntimes = null

async function getAvailableRuntimes() {
	if (cachedRuntimes) return cachedRuntimes
	const results = await Promise.all(
		RUNTIME_CANDIDATES.map(async (rt) => {
			const version = await detectCommandVersion(rt.command, rt.versionArgs)
			if (!version) return null
			return { ...rt, version }
		})
	)
	cachedRuntimes = results.filter(Boolean)
	return cachedRuntimes
}

function runProcess(cmd, args, { cwd, stdin = "", timeoutMs = 10000 }) {
	return new Promise((resolve) => {
		const child = spawn(cmd, args, { cwd, windowsHide: true })
		let stdout = ""
		let stderr = ""
		let timedOut = false

		const timer = setTimeout(() => {
			timedOut = true
			child.kill("SIGKILL")
		}, timeoutMs)

		child.stdout.on("data", (chunk) => {
			stdout += chunk.toString()
		})
		child.stderr.on("data", (chunk) => {
			stderr += chunk.toString()
		})
		child.on("error", (err) => {
			clearTimeout(timer)
			resolve({ stdout, stderr: err.message, code: 1 })
		})
		child.on("close", (code) => {
			clearTimeout(timer)
			if (timedOut) {
				stderr += `\nExecution timed out after ${timeoutMs / 1000}s`
			}
			resolve({ stdout, stderr, code: code ?? 0 })
		})

		if (stdin) {
			child.stdin.write(stdin)
		}
		child.stdin.end()
	})
}

router.get("/runtimes", async (_req, res) => {
	const runtimes = await getAvailableRuntimes()
	res.json(
		runtimes.map(({ language, version, aliases }) => ({
			language,
			version,
			aliases,
		}))
	)
})

router.post("/execute", async (req, res) => {
	const { language, files, stdin = "" } = req.body || {}
	if (!language || !Array.isArray(files) || files.length === 0) {
		return res.status(400).json({ message: "Missing language or files" })
	}

	const runtimes = await getAvailableRuntimes()
	const normalized = language.toLowerCase()
	const runtime = runtimes.find(
		(rt) =>
			rt.language.toLowerCase() === normalized ||
			rt.aliases.includes(normalized)
	)
	if (!runtime) {
		return res
			.status(400)
			.json({ message: `Unsupported runtime: ${language}` })
	}

	const tmpDir = path.join(
		os.tmpdir(),
		`code-metis-${crypto.randomUUID()}`
	)
	try {
		await fs.mkdir(tmpDir, { recursive: true })
		const mainFile = files[0]
		const safeName = path.basename(mainFile.name || `main${runtime.ext}`)
		const filePath = path.join(tmpDir, safeName)
		await fs.writeFile(filePath, mainFile.content ?? "", "utf8")

		const outPath = path.join(
			tmpDir,
			process.platform === "win32" ? "main.exe" : "main"
		)

		if (runtime.compile) {
			const compileSpec = runtime.compile(filePath, outPath)
			const compileResult = await runProcess(
				compileSpec.cmd,
				compileSpec.args,
				{ cwd: tmpDir, timeoutMs: 15000 }
			)
			if (compileResult.code !== 0) {
				return res.json({
					language: runtime.language,
					version: runtime.version,
					run: compileResult,
				})
			}
		}

		const runSpec = runtime.run(filePath, outPath)
		const runResult = await runProcess(runSpec.cmd, runSpec.args, {
			cwd: tmpDir,
			stdin,
			timeoutMs: 10000,
		})

		return res.json({
			language: runtime.language,
			version: runtime.version,
			run: runResult,
		})
	} catch (err) {
		return res
			.status(500)
			.json({ message: err.message || "Execution failed" })
	} finally {
		await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
	}
})

export default router
