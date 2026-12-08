import Select from "@/components/common/Select";
import { useSettings } from "@/context/SettingContext";
import useResponsive from "@/hooks/useResponsive";
import { editorFonts } from "@/resources/Fonts";
import { editorThemes } from "@/resources/Themes";
import { langNames } from "@uiw/codemirror-extensions-langs";
import { useEffect } from "react";
function SettingsView() {
    const { theme, setTheme, language, setLanguage, fontSize, setFontSize, fontFamily, setFontFamily, showGitHubCorner, setShowGitHubCorner, darkMode, setDarkMode, resetSettings, } = useSettings();
    const { viewHeight } = useResponsive();
    const handleFontFamilyChange = (e) => setFontFamily(e.target.value);
    const handleThemeChange = (e) => setTheme(e.target.value);
    const handleLanguageChange = (e) => setLanguage(e.target.value);
    const handleFontSizeChange = (e) => setFontSize(parseInt(e.target.value));
    const handleShowGitHubCornerChange = (e) => setShowGitHubCorner(e.target.checked);
    useEffect(() => {
        // Set editor font family
        const editor = document.querySelector(".cm-editor > .cm-scroller");
        if (editor !== null) {
            editor.style.fontFamily = `${fontFamily}, monospace`;
        }
    }, [fontFamily]);
    return (<div className="flex flex-col items-center gap-2 p-4" style={{ height: viewHeight }}>
            <h1 className="view-title">Settings</h1>
            {/* Choose Font Family option */}
            <div className="flex w-full items-end gap-2">
                <Select onChange={handleFontFamilyChange} value={fontFamily} options={editorFonts} title="Font Family"/>
                {/* Choose font size option */}
                <select value={fontSize} onChange={handleFontSizeChange} className="rounded-md border-none bg-darkHover px-4 py-2 text-light outline-none" title="Font Size">
                    {[...Array(13).keys()].map((size) => {
            return (<option key={size} value={size + 12}>
                                {size + 12}
                            </option>);
        })}
                </select>
            </div>
            {/* Choose theme option */}
            <Select onChange={handleThemeChange} value={theme} options={Object.keys(editorThemes)} title="Theme"/>
            {/* Choose language option */}
            <Select onChange={handleLanguageChange} value={language} options={langNames} title="Language"/>
            {/* Dark theme toggle */}
            <div className="mt-2 flex w-full items-center justify-between">
                <label htmlFor="dark-theme-toggle">Dark Theme</label>
                <label className="relative inline-flex cursor-pointer items-center">
                    <input id="dark-theme-toggle" type="checkbox" className="peer sr-only" checked={darkMode} onChange={(e) => setDarkMode(e.target.checked)}/>
                    <div className="peer h-6 w-11 rounded-full bg-darkHover after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-light after:transition-all after:content-[''] peer-checked:bg-primary peer-checked:after:translate-x-full peer-checked:after:bg-onPrimary"/>
                </label>
            </div>
            <button className="mt-auto w-full rounded-md border-none bg-darkHover px-4 py-2 text-light outline-none" onClick={resetSettings}>
                Reset to default
            </button>
        </div>);
}
export default SettingsView;
