import "./styles/App.scss";
import { Router, Route } from "@solidjs/router";
import Home from "./Views/Home";
import Layout from "./Views/Layout";
import BoardEditorView from "./Views/BoardEditorView";
import Sites from "./Views/Sites";
import Help from "./Views/Help";
import GameView from "./Views/GameView";
import { useThemes } from "./theming/thememanager";
import Play from "./Views/Play";
import {
    ContentContext,
    useContentContext,
} from "./components/common/ContentContext";
import { Toaster } from "solid-toast";
import Puzzles from "./Views/Puzzles";
import LibraryFolder from "./Views/LibraryFolder";
import History from "./Views/History";
import Settings from "./Views/Settings";
import GuessTheMove from "./Views/GuessTheMove";
import Databases from "./Views/Databases";
import ScanView from "./Views/ScanView";
import BookScanView from "./Views/BookScanView";
import PdfReader from "./Views/PdfReader";
import Books from "./Views/Books";
import Repertoires from "./Views/Repertoires";
import RepertoireTrainer from "./Views/RepertoireTrainer";
import Vision from "./Views/Vision";
import OpeningTrainer from "./Views/OpeningTrainer";

function App() {
    // dynamically load css in assets folder
    useThemes();

    const contentContext = useContentContext();

    return (
        <ContentContext.Provider value={contentContext}>
            <Router root={Layout}>
                <Route path="/" component={Home} />
                <Route
                    path="/game"
                    component={GameView}
                    info={{ engine: false }}
                />
                <Route path="/boardeditor" component={BoardEditorView} />
                <Route path="/sites" component={Sites} />
                <Route path="/help" component={Help} />
                <Route path="/play" component={Play} />
                <Route path="/library" component={LibraryFolder} />
                <Route path="/history" component={History} />
                <Route path="/settings" component={Settings} />
                <Route path="/guess" component={GuessTheMove} />
                <Route path="/databases" component={Databases} />
                <Route path="/scan" component={ScanView} />
                <Route path="/scan-book" component={BookScanView} />
                <Route path="/reader" component={PdfReader} />
                <Route path="/books" component={Books} />
                <Route path="/repertoires" component={Repertoires} />
                <Route path="/repertoire" component={RepertoireTrainer} />
                <Route path="/vision" component={Vision} />
                <Route path="/openings" component={OpeningTrainer} />

                <Route
                    path="/analysis"
                    component={GameView}
                    info={{ engine: true }}
                />
                <Route
                    path="/puzzles"
                    component={Puzzles}
                    info={{ puzzle: true }}
                />
                <Route
                    path="/puzzle"
                    component={GameView}
                    info={{ puzzle: true }}
                />
            </Router>
            <Toaster containerClassName="toaster-container" />
        </ContentContext.Provider>
    );
}

export default App;
