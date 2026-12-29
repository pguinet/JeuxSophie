// Mêmes règles que chat2/, appliquées à etage13/.
import base from '../chat2/eslint.config.js';

const [navigateur, node] = base;
export default [
    { ...navigateur, files: ['etage13/js/**/*.js'], languageOptions: { ...navigateur.languageOptions,
        globals: { ...navigateur.languageOptions.globals, addEventListener: 'readonly', removeEventListener: 'readonly', matchMedia: 'readonly', speechSynthesis: 'readonly', SpeechSynthesisUtterance: 'readonly', globalThis: 'readonly' } } },
    { ...node, files: ['etage13/test/**/*.js', 'etage13/eslint.config.js'] },
];
