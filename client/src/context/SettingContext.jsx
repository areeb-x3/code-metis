import useLocalStorage from "@/hooks/useLocalStorage"
import { createContext, useContext, useEffect, useState } from "react"

const SettingContext = createContext(null)

export const useSettings = () => {
    const context = useContext(SettingContext)
    if (!context) {
        throw new Error(
            "useSettings must be used within a SettingContextProvider"
        )
    }
    return context
}

const defaultSettings = {
    theme: "Aura",
    language: "Javascript",
    fontSize: 16,
    fontFamily: "Fira Code",
    darkMode: false,
}

function SettingContextProvider({ children }) {
    const { getItem } = useLocalStorage()
    const storedSettings = JSON.parse(getItem("settings") || "{}")

    const storedTheme =
        storedSettings.theme !== undefined
            ? storedSettings.theme
            : defaultSettings.theme
    const storedLanguage =
        storedSettings.language !== undefined
            ? storedSettings.language
            : defaultSettings.language
    const storedFontSize =
        storedSettings.fontSize !== undefined
            ? storedSettings.fontSize
            : defaultSettings.fontSize
    const storedFontFamily =
        storedSettings.fontFamily !== undefined
            ? storedSettings.fontFamily
            : defaultSettings.fontFamily
    const storedShowGitHubCorner =
        storedSettings.showGitHubCorner !== undefined
            ? storedSettings.showGitHubCorner
            : defaultSettings.showGitHubCorner
    const storedDarkMode =
        storedSettings.darkMode !== undefined
            ? storedSettings.darkMode
            : defaultSettings.darkMode

    const [theme, setTheme] = useState(storedTheme)
    const [language, setLanguage] = useState(storedLanguage)
    const [fontSize, setFontSize] = useState(storedFontSize)
    const [fontFamily, setFontFamily] = useState(storedFontFamily)
    const [showGitHubCorner, setShowGitHubCorner] = useState(
        storedShowGitHubCorner
    )
    const [darkMode, setDarkMode] = useState(storedDarkMode)

    const resetSettings = () => {
        setTheme(defaultSettings.theme)
        setLanguage(defaultSettings.language)
        setFontSize(defaultSettings.fontSize)
        setFontFamily(defaultSettings.fontFamily)
        setShowGitHubCorner(defaultSettings.showGitHubCorner)
        setDarkMode(defaultSettings.darkMode)
    }

    useEffect(() => {
        document.documentElement.classList.toggle("dark-theme", darkMode)
    }, [darkMode])

    useEffect(() => {
        const updatedSettings = {
            theme,
            language,
            fontSize,
            fontFamily,
            showGitHubCorner,
            darkMode,
        }
        localStorage.setItem("settings", JSON.stringify(updatedSettings))
    }, [theme, language, fontSize, fontFamily, showGitHubCorner, darkMode])

    return (
        <SettingContext.Provider
            value={{
                theme,
                setTheme,
                language,
                setLanguage,
                fontSize,
                setFontSize,
                fontFamily,
                setFontFamily,
                showGitHubCorner,
                setShowGitHubCorner,
                darkMode,
                setDarkMode,
                resetSettings,
            }}
        >
            {children}
        </SettingContext.Provider>
    )
}

export { SettingContextProvider }
export default SettingContext
