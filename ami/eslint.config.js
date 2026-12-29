// Mêmes règles que chat2/, appliquées à ami/.
import base from '../chat2/eslint.config.js';

const [navigateur, node] = base;
export default [
    { ...navigateur, files: ['ami/js/**/*.js'], languageOptions: { ...navigateur.languageOptions,
        globals: { ...navigateur.languageOptions.globals, addEventListener: 'readonly', removeEventListener: 'readonly', matchMedia: 'readonly' } } },
    { ...node, files: ['ami/test/**/*.js', 'ami/eslint.config.js'] },
];
