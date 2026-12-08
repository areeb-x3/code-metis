import { useAppContext } from "@/context/AppContext"
import { useSocket } from "@/context/SocketContext"
import { SocketEvent } from "@/types/socket"
import { USER_CONNECTION_STATUS, USER_ROLE } from "@/types/user"
import Avatar from "react-avatar"

function Users() {
    const { users } = useAppContext()
    return (
        <div className="flex min-h-[200px] flex-grow justify-center overflow-y-auto py-2">
            <div className="flex h-full w-full flex-wrap items-start gap-x-2 gap-y-6">
                {users.map((user) => {
                    return <User key={user.socketId} user={user} />
                })}
            </div>
        </div>
    )
}

const ROLE_LABELS = {
    [USER_ROLE.HOST]: "Host",
    [USER_ROLE.EDITOR]: "Editor",
    [USER_ROLE.READER]: "Reader",
}

const User = ({ user }) => {
    const { currentUser } = useAppContext()
    const { socket } = useSocket()
    const { username, status, role = USER_ROLE.READER, socketId } = user
    const isCurrentUserHost = currentUser.role === USER_ROLE.HOST
    const isTargetHost = role === USER_ROLE.HOST
    const title = `${username} (${ROLE_LABELS[role] || role}) - ${
        status === USER_CONNECTION_STATUS.ONLINE ? "online" : "offline"
    }`

    const handleRoleToggle = () => {
        const nextRole =
            role === USER_ROLE.READER ? USER_ROLE.EDITOR : USER_ROLE.READER
        socket.emit(SocketEvent.UPDATE_USER_ROLE, {
            targetSocketId: socketId,
            role: nextRole,
        })
    }

    return (
        <div
            className="relative flex w-[110px] flex-col items-center gap-1.5"
            title={title}
        >
            <Avatar name={username} size="50" round={"12px"} title={title} />
            <p className="line-clamp-2 max-w-full text-ellipsis break-words text-center text-sm">
                {username}
            </p>
            <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    role === USER_ROLE.HOST
                        ? "bg-primary text-onPrimary"
                        : role === USER_ROLE.EDITOR
                        ? "bg-accent text-onPrimary"
                        : "bg-darkHover text-light"
                }`}
            >
                {ROLE_LABELS[role] || role}
            </span>
            {isCurrentUserHost && !isTargetHost && (
                <button
                    onClick={handleRoleToggle}
                    className="mt-0.5 rounded bg-darkHover px-2 py-0.5 text-[11px] font-medium text-light transition-colors hover:bg-primary hover:text-onPrimary"
                >
                    {role === USER_ROLE.READER ? "Promote" : "Demote"}
                </button>
            )}
            <div
                className={`absolute right-5 top-0 h-3 w-3 rounded-full ${
                    status === USER_CONNECTION_STATUS.ONLINE
                        ? "bg-green-500"
                        : "bg-danger"
                }`}
            ></div>
        </div>
    )
}

export default Users
