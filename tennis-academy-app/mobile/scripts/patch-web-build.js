// Expo no permite personalizar el index.html que genera "expo export --platform web"
// sin eyectar el proyecto, asi que este script lo retoca despues de exportar: agrega
// las meta tags que iOS Safari necesita para que "Agregar a inicio" se vea y se
// comporte como una app (sin la barra de Safari), y copia el icono de 180x180 que pide
// Apple para ese acceso directo (apple-touch-icon.png, generado junto al resto de los
// iconos -- ver mobile/assets/).
const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, '..', 'dist');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  console.error('No se encontro dist/index.html -- corre "expo export --platform web" primero.');
  process.exit(1);
}

const appleTags = `
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="RD Tennis">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
`;

let html = fs.readFileSync(indexPath, 'utf8');
if (!html.includes('apple-mobile-web-app-capable')) {
  html = html.replace('</head>', `${appleTags}</head>`);
  fs.writeFileSync(indexPath, html);
}

fs.copyFileSync(
  path.join(__dirname, '..', 'assets', 'apple-touch-icon.png'),
  path.join(distDir, 'apple-touch-icon.png')
);

const manifest = {
  name: 'RD Tennis Academy',
  short_name: 'RD Tennis',
  start_url: '/',
  display: 'standalone',
  background_color: '#ffffff',
  theme_color: '#9e65d6',
  icons: [{ src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
};
fs.writeFileSync(path.join(distDir, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

console.log('dist/index.html listo para "Agregar a inicio" en iOS/Android.');
