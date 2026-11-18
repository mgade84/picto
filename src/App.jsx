import { useMemo, useState } from "react";
import { Route, Routes } from "react-router";
import Drawer from "./components/Drawer";
import StorageWarning from "./components/StorageWarning";
import TopBar from "./components/TopBar";
import CollectionsProvider from "./context/CollectionsProvider";
import DrawerProvider from "./context/DrawerProvider";
import EditLockProvider from "./context/EditLockProvider";
import PreferencesProvider from "./context/PreferencesProvider";
import ProgressProvider from "./context/ProgressProvider";
import FavoritesProvider from "./context/FavoritesProvider";
import { ResetContext } from "./context/resetContext";
import { deleteAllImages } from "./images/imageStore";
import { forgetSearches } from "./hooks/searchMemory";
import LanguageProvider from "./i18n/LanguageProvider";
import About from "./pages/About";
import CollectionList from "./pages/CollectionList";
import ImportLink from "./pages/ImportLink";
import PrintSequence from "./pages/PrintSequence";
import Sequence from "./pages/Sequence";
import Settings from "./pages/Settings";
import { Pages } from "./SiteMap";

export default function App() {
    // Bumped after deleting all data: the providers below remount with a new
    // key and read the now empty storage, so the app starts over with
    // defaults without reloading the page.
    const [generation, setGeneration] = useState(0);
    const [notice, setNotice] = useState(false);
    const reset = useMemo(
        () => ({
            async resetAll() {
                await deleteAllImages();
                // Everything in localStorage is Picto's (one origin per app),
                // including the pre-0.3 key that would otherwise be migrated again.
                localStorage.clear();
                forgetSearches();
                setNotice(true);
                setGeneration(g => g + 1);
            },
            notice,
            dismissNotice: () => setNotice(false),
        }),
        [notice]
    );

    return (
        <ResetContext value={reset}>
            <AppProviders key={generation} />
        </ResetContext>
    );
}

function AppProviders() {
    return (
        <LanguageProvider>
            <PreferencesProvider>
                <CollectionsProvider>
                    <FavoritesProvider>
                    <ProgressProvider>
                    <EditLockProvider>
                        <DrawerProvider>
                            <TopBar />
                            <Drawer />
                        </DrawerProvider>
                        <StorageWarning />
                        <Routes>
                            <Route path={Pages.home} element={<CollectionList />} />
                            <Route path={Pages.sequence} element={<Sequence />} />
                            <Route path={Pages.print} element={<PrintSequence />} />
                            <Route path={Pages.importLink} element={<ImportLink />} />
                            <Route path={Pages.settings} element={<Settings />} />
                            <Route path={Pages.about} element={<About />} />
                            <Route path="*" element={<CollectionList />} />
                        </Routes>
                    </EditLockProvider>
                    </ProgressProvider>
                    </FavoritesProvider>
                </CollectionsProvider>
            </PreferencesProvider>
        </LanguageProvider>
    );
}
