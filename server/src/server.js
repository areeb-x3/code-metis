import express from "express"
import dotenv from "dotenv"
import http from "http"
import cors from "cors"
import { Server } from "socket.io"
import path from "path"
import { fileURLToPath } from "url"
import { SocketEvent } from "./constants/socket.js"
import { USER_CONNECTION_STATUS, USER_ROLE } from "./constants/user.js"
import executeRouter from "./routes/execute.js"

dotenv.config()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()

app.use(express.json())

const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "*"

app.use(cors({ origin: CLIENT_ORIGIN }))

app.use("/api/v2", executeRouter)

app.use(express.static(path.join(__dirname, "..", "public")))

const server = http.createServer(app)
const io = new Server(server, {
	cors: {
		origin: CLIENT_ORIGIN,
	},
	maxHttpBufferSize: 1e8,
	pingTimeout: 60000,
})

let userSocketMap = []
const roomChatHistory = new Map()

function getUsersInRoom(roomId) {
	return userSocketMap.filter((user) => user.roomId == roomId)
}

function getRoomId(socketId) {
	const roomId = userSocketMap.find(
		(user) => user.socketId === socketId
	)?.roomId

	if (!roomId) {
		console.error("Room ID is undefined for socket ID:", socketId)
		return null
	}
	return roomId
}

function getUserBySocketId(socketId) {
	const user = userSocketMap.find((user) => user.socketId === socketId)
	if (!user) {
		console.error("User not found for socket ID:", socketId)
		return null
	}
	return user
}

function canEdit(socketId) {
	const user = getUserBySocketId(socketId)
	return Boolean(
		user && (user.role === USER_ROLE.HOST || user.role === USER_ROLE.EDITOR)
	)
}

io.on("connection", (socket) => {
	// Handle user actions
	socket.on(SocketEvent.JOIN_REQUEST, ({ roomId, username }) => {
		const existingUsers = getUsersInRoom(roomId)
		const isUsernameExist = existingUsers.filter(
			(u) => u.username === username
		)
		if (isUsernameExist.length > 0) {
			io.to(socket.id).emit(SocketEvent.USERNAME_EXISTS)
			return
		}

		const role =
			existingUsers.length === 0 ? USER_ROLE.HOST : USER_ROLE.READER

		const user = {
			username,
			roomId,
			role,
			status: USER_CONNECTION_STATUS.ONLINE,
			cursorPosition: 0,
			typing: false,
			socketId: socket.id,
			currentFile: null,
		}
		userSocketMap.push(user)
		socket.join(roomId)
		socket.broadcast.to(roomId).emit(SocketEvent.USER_JOINED, { user })
		const users = getUsersInRoom(roomId)
		io.to(socket.id).emit(SocketEvent.JOIN_ACCEPTED, { user, users })
		io.to(socket.id).emit(SocketEvent.SYNC_MESSAGES, {
			messages: roomChatHistory.get(roomId) || [],
		})
	})

	socket.on("disconnecting", () => {
		const user = getUserBySocketId(socket.id)
		if (!user) return
		const roomId = user.roomId
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.USER_DISCONNECTED, { user })
		userSocketMap = userSocketMap.filter((u) => u.socketId !== socket.id)
		socket.leave(roomId)
	})

	// Handle file actions
	socket.on(
		SocketEvent.SYNC_FILE_STRUCTURE,
		({ fileStructure, openFiles, activeFile, socketId }) => {
			io.to(socketId).emit(SocketEvent.SYNC_FILE_STRUCTURE, {
				fileStructure,
				openFiles,
				activeFile,
			})
		}
	)

	socket.on(
		SocketEvent.DIRECTORY_CREATED,
		({ parentDirId, newDirectory }) => {
			if (!canEdit(socket.id)) return
			const roomId = getRoomId(socket.id)
			if (!roomId) return
			socket.broadcast.to(roomId).emit(SocketEvent.DIRECTORY_CREATED, {
				parentDirId,
				newDirectory,
			})
		}
	)

	socket.on(SocketEvent.DIRECTORY_UPDATED, ({ dirId, children }) => {
		if (!canEdit(socket.id)) return
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.DIRECTORY_UPDATED, {
			dirId,
			children,
		})
	})

	socket.on(SocketEvent.DIRECTORY_RENAMED, ({ dirId, newName }) => {
		if (!canEdit(socket.id)) return
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.DIRECTORY_RENAMED, {
			dirId,
			newName,
		})
	})

	socket.on(SocketEvent.DIRECTORY_DELETED, ({ dirId }) => {
		if (!canEdit(socket.id)) return
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.DIRECTORY_DELETED, { dirId })
	})

	socket.on(SocketEvent.FILE_CREATED, ({ parentDirId, newFile }) => {
		if (!canEdit(socket.id)) return
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.FILE_CREATED, { parentDirId, newFile })
	})

	socket.on(SocketEvent.FILE_UPDATED, ({ fileId, newContent }) => {
		if (!canEdit(socket.id)) return
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.FILE_UPDATED, {
			fileId,
			newContent,
		})
	})

	socket.on(SocketEvent.FILE_RENAMED, ({ fileId, newName }) => {
		if (!canEdit(socket.id)) return
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.FILE_RENAMED, {
			fileId,
			newName,
		})
	})

	socket.on(SocketEvent.FILE_DELETED, ({ fileId }) => {
		if (!canEdit(socket.id)) return
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.FILE_DELETED, { fileId })
	})

	// Handle role changes (Host only)
	socket.on(SocketEvent.UPDATE_USER_ROLE, ({ targetSocketId, role }) => {
		const requester = getUserBySocketId(socket.id)
		if (!requester || requester.role !== USER_ROLE.HOST) return
		if (role !== USER_ROLE.EDITOR && role !== USER_ROLE.READER) return

		const target = getUserBySocketId(targetSocketId)
		if (!target || target.roomId !== requester.roomId) return
		if (target.role === USER_ROLE.HOST) return

		userSocketMap = userSocketMap.map((u) =>
			u.socketId === targetSocketId ? { ...u, role } : u
		)
		const updatedUsers = getUsersInRoom(requester.roomId)
		io.to(requester.roomId).emit(SocketEvent.USER_ROLE_UPDATED, {
			socketId: targetSocketId,
			role,
			users: updatedUsers,
		})
	})

	// Handle user status
	socket.on(SocketEvent.USER_OFFLINE, ({ socketId }) => {
		userSocketMap = userSocketMap.map((user) => {
			if (user.socketId === socketId) {
				return { ...user, status: USER_CONNECTION_STATUS.OFFLINE }
			}
			return user
		})
		const roomId = getRoomId(socketId)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.USER_OFFLINE, { socketId })
	})

	socket.on(SocketEvent.USER_ONLINE, ({ socketId }) => {
		userSocketMap = userSocketMap.map((user) => {
			if (user.socketId === socketId) {
				return { ...user, status: USER_CONNECTION_STATUS.ONLINE }
			}
			return user
		})
		const roomId = getRoomId(socketId)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.USER_ONLINE, { socketId })
	})

	// Handle chat actions
	socket.on(SocketEvent.SEND_MESSAGE, ({ message }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		if (!roomChatHistory.has(roomId)) {
			roomChatHistory.set(roomId, [])
		}
		roomChatHistory.get(roomId).push(message)
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.RECEIVE_MESSAGE, { message })
	})

	// Handle cursor position and selection
	socket.on(
		SocketEvent.TYPING_START,
		({ cursorPosition, selectionStart, selectionEnd }) => {
			userSocketMap = userSocketMap.map((user) => {
				if (user.socketId === socket.id) {
					return {
						...user,
						typing: true,
						cursorPosition,
						selectionStart,
						selectionEnd,
					}
				}
				return user
			})
			const user = getUserBySocketId(socket.id)
			if (!user) return
			const roomId = user.roomId
			socket.broadcast.to(roomId).emit(SocketEvent.TYPING_START, { user })
		}
	)

	socket.on(SocketEvent.TYPING_PAUSE, () => {
		userSocketMap = userSocketMap.map((user) => {
			if (user.socketId === socket.id) {
				return { ...user, typing: false }
			}
			return user
		})
		const user = getUserBySocketId(socket.id)
		if (!user) return
		const roomId = user.roomId
		socket.broadcast.to(roomId).emit(SocketEvent.TYPING_PAUSE, { user })
	})

	// Handle cursor movement without typing
	socket.on(
		SocketEvent.CURSOR_MOVE,
		({ cursorPosition, selectionStart, selectionEnd }) => {
			userSocketMap = userSocketMap.map((user) => {
				if (user.socketId === socket.id) {
					return {
						...user,
						cursorPosition,
						selectionStart,
						selectionEnd,
					}
				}
				return user
			})
			const user = getUserBySocketId(socket.id)
			if (!user) return
			const roomId = user.roomId
			socket.broadcast.to(roomId).emit(SocketEvent.CURSOR_MOVE, { user })
		}
	)

	socket.on(SocketEvent.REQUEST_DRAWING, () => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast
			.to(roomId)
			.emit(SocketEvent.REQUEST_DRAWING, { socketId: socket.id })
	})

	socket.on(SocketEvent.SYNC_DRAWING, ({ drawingData, socketId }) => {
		socket.broadcast
			.to(socketId)
			.emit(SocketEvent.SYNC_DRAWING, { drawingData })
	})

	socket.on(SocketEvent.DRAWING_UPDATE, ({ snapshot }) => {
		const roomId = getRoomId(socket.id)
		if (!roomId) return
		socket.broadcast.to(roomId).emit(SocketEvent.DRAWING_UPDATE, {
			snapshot,
		})
	})
})

const HOST = process.env.HOST || "0.0.0.0"
const PORT = process.env.PORT || 3000

app.get("/", (req, res) => {
	res.sendFile(path.join(__dirname, "..", "public", "index.html"))
})

server.listen(PORT, HOST, () => {
	console.log(`Listening on http://${HOST}:${PORT}`)
})
