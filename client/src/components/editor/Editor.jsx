import { useAppContext } from "@/context/AppContext";
import { useFileSystem } from "@/context/FileContext";
import { useSettings } from "@/context/SettingContext";
import { useSocket } from "@/context/SocketContext";
import usePageEvents from "@/hooks/usePageEvents";
import useResponsive from "@/hooks/useResponsive";
import { editorThemes } from "@/resources/Themes";
import { SocketEvent } from "@/types/socket";
import { USER_ROLE } from "@/types/user";
import { color } from "@uiw/codemirror-extensions-color";
import { hyperLink } from "@uiw/codemirror-extensions-hyper-link";
import { loadLanguage } from "@uiw/codemirror-extensions-langs";
import langMap from "lang-map";
import CodeMirror, { scrollPastEnd, } from "@uiw/react-codemirror";
import { EditorView } from "@codemirror/view";
import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import toast from "react-hot-toast";
import { collaborativeHighlighting, updateRemoteUsers } from "./collaborativeHighlighting";
const resolveLanguageExtension = (language) => {
    if (!language)
        return null;
    const normalized = language.toLowerCase().trim();
    const direct = loadLanguage(normalized);
    if (direct)
        return direct;
    const aliases = {
        javascript: "js",
        typescript: "ts",
        csharp: "cs",
        "c#": "cs",
        "c++": "cpp",
        rust: "rs",
        ruby: "rb",
        shell: "sh",
        kotlin: "kt",
        haskell: "hs",
        clojure: "clj",
        erlang: "erl",
        perl: "pl",
        plaintext: "text",
        txt: "text",
    };
    if (aliases[normalized]) {
        const aliased = loadLanguage(aliases[normalized]);
        if (aliased)
            return aliased;
    }
    const extensions = langMap.extensions(normalized) || [];
    for (const ext of extensions) {
        const extLang = loadLanguage(ext.toLowerCase());
        if (extLang)
            return extLang;
    }
    return null;
};
function Editor() {
    const { users, currentUser } = useAppContext();
    const { activeFile, setActiveFile } = useFileSystem();
    const { theme, language, fontSize } = useSettings();
    const { socket } = useSocket();
    const { viewHeight } = useResponsive();
    const [timeOut, setTimeOut] = useState(setTimeout(() => { }, 0));
    const filteredUsers = useMemo(() => users.filter((u) => u.username !== currentUser.username), [users, currentUser]);
    const [extensions, setExtensions] = useState([]);
    const editorRef = useRef(null);
    const lastCursorPositionRef = useRef(0);
    const lastSelectionRef = useRef({});
    const cursorMoveTimeoutRef = useRef(null);
    const isReadOnly = currentUser.role === USER_ROLE.READER;
    const onCodeChange = (code, view) => {
        if (!activeFile || isReadOnly)
            return;
        const file = { ...activeFile, content: code };
        setActiveFile(file);
        // Get cursor position and selection range
        const selection = view.state?.selection?.main;
        const cursorPosition = selection?.head || 0;
        const selectionStart = selection?.from;
        const selectionEnd = selection?.to;
        // Emit cursor and selection data
        socket.emit(SocketEvent.TYPING_START, {
            cursorPosition,
            selectionStart,
            selectionEnd
        });
        socket.emit(SocketEvent.FILE_UPDATED, {
            fileId: activeFile.id,
            newContent: code,
        });
        clearTimeout(timeOut);
        const newTimeOut = setTimeout(() => socket.emit(SocketEvent.TYPING_PAUSE), 1000);
        setTimeOut(newTimeOut);
    };
    // Handle cursor/selection changes without typing
    const handleSelectionChange = useCallback((view) => {
        if (!view.selectionSet)
            return;
        const selection = view.state?.selection?.main;
        const cursorPosition = selection?.head || 0;
        const selectionStart = selection?.from;
        const selectionEnd = selection?.to;
        // Check if cursor or selection actually changed
        const cursorChanged = cursorPosition !== lastCursorPositionRef.current;
        const selectionChanged = selectionStart !== lastSelectionRef.current.start || selectionEnd !== lastSelectionRef.current.end;
        if (cursorChanged || selectionChanged) {
            lastCursorPositionRef.current = cursorPosition;
            lastSelectionRef.current = { start: selectionStart, end: selectionEnd };
            // Clear existing timeout
            if (cursorMoveTimeoutRef.current) {
                clearTimeout(cursorMoveTimeoutRef.current);
            }
            // Debounce cursor move events
            cursorMoveTimeoutRef.current = setTimeout(() => {
                socket.emit(SocketEvent.CURSOR_MOVE, {
                    cursorPosition,
                    selectionStart,
                    selectionEnd
                });
            }, 100); // 100ms debounce
        }
    }, [socket]);
    // Listen wheel event to zoom in/out and prevent page reload
    usePageEvents();
    useEffect(() => {
        const extensions = [
            color,
            hyperLink,
            collaborativeHighlighting(),
            EditorView.updateListener.of(handleSelectionChange),
            scrollPastEnd(),
        ];
        const langExt = resolveLanguageExtension(language);
        if (langExt) {
            extensions.push(langExt);
        }
        else {
            toast.error("Syntax highlighting is unavailable for this language. Please adjust the editor settings; it may be listed under a different name.", {
                id: "lang-unavailable",
                duration: 5000,
            });
        }
        setExtensions(extensions);
    }, [language, handleSelectionChange]);
    // Update remote users when filteredUsers changes
    useEffect(() => {
        if (editorRef.current?.view) {
            editorRef.current.view.dispatch({
                effects: updateRemoteUsers.of(filteredUsers)
            });
        }
    }, [filteredUsers]);
    return (<CodeMirror ref={editorRef} theme={editorThemes[theme]} onChange={onCodeChange} value={activeFile?.content} extensions={extensions} readOnly={isReadOnly} editable={!isReadOnly} minHeight="100%" maxWidth="100vw" style={{
            fontSize: fontSize + "px",
            height: viewHeight,
            position: "relative",
        }}/>);
}
export default Editor;
