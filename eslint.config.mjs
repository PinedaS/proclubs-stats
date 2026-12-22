// ESLint (revisor de código): reglas recomendadas, sin estilo (el formato lo pone Prettier).
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['**/node_modules/**', 'collector/**', 'supabase/**'] },
  js.configs.recommended,
  { files: ['dashboard/**/*.js'], languageOptions: { sourceType: 'module', globals: { ...globals.browser } } },
  { files: ['bot/**/*.{js,mjs}', '.github/scripts/**/*.mjs', 'tools/**/*.mjs', 'dashboard/test/**/*.mjs'], languageOptions: { sourceType: 'module', globals: { ...globals.node } } },
];
