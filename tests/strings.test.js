import {LANGUAGES, resolveLanguage, stringsFor} from '../extension/strings.js';
import {equal, test} from './harness.js';

const keys = value => (value !== null && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, keys(value[key])])) : typeof value);

test('la scelta dell\'utente prevale sulla lingua del sistema', () => {
    equal(resolveLanguage('en', ['it_IT.UTF-8', 'it', 'C']), 'en');
    equal(resolveLanguage('it', ['en_US.UTF-8', 'en', 'C']), 'it');
});

test('in automatico segue la prima lingua di sistema disponibile', () => {
    equal(resolveLanguage('', ['it_IT.UTF-8', 'it_IT', 'it', 'C']), 'it');
    equal(resolveLanguage('', ['en_GB', 'en', 'it', 'C']), 'en');
    equal(resolveLanguage('', ['de_DE', 'de', 'it_CH', 'it', 'C']), 'it');
    equal(resolveLanguage('', ['it@euro', 'C']), 'it');
});

test('inglese se la lingua non è tradotta o il valore è sconosciuto', () => {
    equal(resolveLanguage('', ['de_DE.UTF-8', 'de', 'C']), 'en');
    equal(resolveLanguage('', []), 'en');
    equal(resolveLanguage('xx', ['C.UTF-8', 'C']), 'en');
    equal(resolveLanguage('toString', ['C']), 'en');
});

test('le traduzioni hanno le stesse voci e nessun testo vuoto', () => {
    LANGUAGES.forEach(language => equal(keys(stringsFor(language)), keys(stringsFor('en'))));
    const texts = value => (typeof value === 'object' ? Object.values(value).flatMap(texts) : [value]);
    LANGUAGES.forEach(language => equal(texts(stringsFor(language)).filter(text => !text.trim()), []));
});
