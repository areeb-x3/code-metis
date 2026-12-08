import axiosInstance from "@/api/pistonApi";
import langMap from "lang-map";
import { createContext, useContext, useEffect, useState, } from "react";
import toast from "react-hot-toast";
import { useFileSystem } from "./FileContext";
import { useAppContext } from "./AppContext";
import { USER_ROLE } from "@/types/user";
const RunCodeContext = createContext(null);
export const useRunCode = () => {
    const context = useContext(RunCodeContext);
    if (context === null) {
        throw new Error("useRunCode must be used within a RunCodeContextProvider");
    }
    return context;
};
const RunCodeContextProvider = ({ children }) => {
    const { activeFile } = useFileSystem();
    const { currentUser } = useAppContext();
    const [input, setInput] = useState("");
    const [output, setOutput] = useState("");
    const [isRunning, setIsRunning] = useState(false);
    const [supportedLanguages, setSupportedLanguages] = useState([]);
    const [selectedLanguage, setSelectedLanguage] = useState({
        language: "",
        version: "",
        aliases: [],
    });
    useEffect(() => {
        const fetchSupportedLanguages = async () => {
            try {
                const languages = await axiosInstance.get("/runtimes");
                setSupportedLanguages(languages.data);
            }
            catch (error) {
                toast.error("Failed to fetch supported languages");
                if (error?.response?.data)
                    console.error(error?.response?.data);
            }
        };
        fetchSupportedLanguages();
    }, []);
    // Set the selected language based on the file extension
    useEffect(() => {
        if (supportedLanguages.length === 0 || !activeFile?.name)
            return;
        const extension = activeFile.name.split(".").pop();
        if (extension) {
            const languageName = langMap.languages(extension);
            const language = supportedLanguages.find((lang) => lang.aliases.includes(extension) ||
                languageName.includes(lang.language.toLowerCase()));
            if (language)
                setSelectedLanguage(language);
        }
        else
            setSelectedLanguage({ language: "", version: "", aliases: [] });
    }, [activeFile?.name, supportedLanguages]);
    const runCode = async () => {
        try {
            if (currentUser.role !== USER_ROLE.HOST) {
                return toast.error("Only the Host can run code");
            }
            if (!selectedLanguage?.language) {
                return toast.error("Please select a language to run the code");
            }
            else if (!activeFile) {
                return toast.error("Please open a file to run the code");
            }
            else {
                toast.loading("Running code...");
            }
            setIsRunning(true);
            const { language, version } = selectedLanguage;
            const response = await axiosInstance.post("/execute", {
                language,
                version,
                files: [{ name: activeFile.name, content: activeFile.content }],
                stdin: input,
            });
            if (response.data.run.stderr) {
                setOutput(response.data.run.stderr);
            }
            else {
                setOutput(response.data.run.stdout);
            }
            setIsRunning(false);
            toast.dismiss();
        }
        catch (error) {
            console.error(error?.response?.data || error);
            setIsRunning(false);
            toast.dismiss();
            toast.error(error?.response?.data?.message || "Failed to run the code");
        }
    };
    return (<RunCodeContext.Provider value={{
            setInput,
            output,
            isRunning,
            supportedLanguages,
            selectedLanguage,
            setSelectedLanguage,
            runCode,
        }}>
            {children}
        </RunCodeContext.Provider>);
};
export { RunCodeContextProvider };
export default RunCodeContext;
