// Mêmes règles que etage13/.
import base from '../chat2/eslint.config.js';

const [navigateur, node] = base;
const plus = Object.fromEntries(['addEventListener', 'removeEventListener', 'globalThis', 'location', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'HTMLInputElement'].map((n) => [n, 'readonly']));
export default [
    { ...navigateur, files: ['passager/js/**/*.js'], languageOptions: { ...navigateur.languageOptions, globals: { ...navigateur.languageOptions.globals, ...plus } } },
    { ...node, files: ['passager/test/**/*.js', 'passager/eslint.config.js'] },
];
