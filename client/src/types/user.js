const USER_CONNECTION_STATUS = {
    OFFLINE: "offline",
    ONLINE: "online",
}

const USER_STATUS = {
    INITIAL: "initial",
    CONNECTING: "connecting",
    ATTEMPTING_JOIN: "attempting-join",
    JOINED: "joined",
    CONNECTION_FAILED: "connection-failed",
    DISCONNECTED: "disconnected",
}

const USER_ROLE = {
    HOST: "host",
    EDITOR: "editor",
    READER: "reader",
}

export { USER_CONNECTION_STATUS, USER_STATUS, USER_ROLE }
