import { createHighlighter, type Highlighter, type ThemeRegistration } from 'shiki';
import datexGrammar from '../assets/datex.tmLanguage.json';
import datexDark from '../assets/datex-dark-color-theme.json';
import datexLight from '../assets/datex-light-color-theme.json';

let highlighterPromise: Promise<Highlighter> | undefined;

export function useShikiHighlighter(): Promise<Highlighter> {
    if (!highlighterPromise) {
        highlighterPromise = createHighlighter({
            themes: [datexDark as ThemeRegistration, datexLight as ThemeRegistration],
            langs: [datexGrammar as never],
        }).catch((error: unknown) => {
            highlighterPromise = undefined;
            throw error;
        });
    }

    return highlighterPromise;
}
