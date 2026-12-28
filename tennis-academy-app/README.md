# RD Tennis Academy - App

App movil (Android/iOS) para RD Tennis Academy: reservar y pagar clases,
mover una clase ya reservada, anotarse en grupos de entrenamiento, suscribirse
para obtener descuentos, y una tienda con productos traidos desde Mercado Libre.

## Marca

- **Nombre**: RD Tennis Academy.
- **Colores corporativos**: morado `#9e65d6` (primario), verde lima `#c3d925`
  (secundario), negro `#000000` y blanco `#ffffff` -- ya aplicados en la app
  movil y el panel de administracion (antes eran verde).
- **Logo**: el escudo con las letras "RD" entrelazadas, en `mobile/assets/`
  (icono, splash, icono adaptativo de Android) y `admin/src/assets/logo.png`
  (sidebar) / `admin/public/favicon.png`.
- **Tipografias del manual de marca** (logo: "High Cruiser", texto: "Helios
  Extended") **no estan aplicadas todavia** -- son fuentes pagas/no estandar
  que no vienen en Google Fonts, asi que hace falta el archivo de la fuente
  (.ttf/.otf, con su licencia) para poder empaquetarlas en la app. Mientras
  tanto la app usa la tipografia por defecto del sistema.

## Arquitectura

```
tennis-academy-app/
  mobile/       App Expo (React Native + TypeScript)
  admin/        Panel de administracion (React + Vite + TypeScript, web)
  functions/    Backend en Firebase Cloud Functions (Node + TypeScript)
  firestore.rules, firestore.indexes.json, firebase.json
```

- **Autenticacion y base de datos**: Firebase Auth + Firestore.
- **Pagos**: Mercado Pago (Checkout Pro). El backend (Cloud Functions) crea la
  preferencia de pago con la credencial privada y confirma el resultado via un
  webhook servidor-a-servidor (`mercadoPagoWebhook`); el celular nunca ve esa
  credencial ni decide si el pago fue aprobado.
- **Tienda (marketplace de afiliados)**: un scraper en Cloud Functions trae
  productos desde paginas de busqueda de Mercado Libre y los guarda en
  Firestore; la app solo lee ese catalogo cacheado. No es una tienda propia:
  la academia no cobra nada por estos productos ni los envia. El boton
  "Comprar en Mercado Libre" abre el link de afiliado del producto (cargado
  a mano desde el panel admin, con la cuenta de Mercado Libre Afiliados de
  la academia) -- si no se cargo un link de afiliado, abre el link normal
  del producto y esa venta no genera comision.

## Modelo de datos (Firestore)

| Coleccion | Contenido |
|---|---|
| `users/{uid}` | perfil, rol (student/coach/admin), estado de suscripcion |
| `classSlots/{id}` | horarios de clase individual abiertos por un profesor |
| `bookings/{id}` | reserva de un usuario sobre un `classSlot` |
| `trainingGroups/{id}` | grupos de entrenamiento (horario fijo, cupos) |
| `subscriptions/{id}` | historial de suscripciones (plan, descuento, vigencia) |
| `payments/{id}` | cada pago via Mercado Pago (pending/authorized/failed) |
| `affiliatedBrands/{id}` | marcas afiliadas y su codigo/% de descuento |
| `products/{id}` | catalogo cacheado desde Mercado Libre, con el link de afiliado opcional |
| `coaches/{id}` | directorio de profesores (nombre, contacto, especialidad, activo) |
| `classPackages/{id}` | catalogo de paquetes de clases comprables (cantidad de clases, precio, vigencia) |
| `userPackages/{id}` | paquete ya comprado por un alumno (creditos usados/restantes, vencimiento) |
| `expenses/{id}` | gasto interno de la academia (canchas, cuerdas, pelotas, sueldos, adicionales, etc) |
| `groupAttendance/{id}` | asistencia de un alumno a una clase grupal en un dia puntual |
| `tournaments/{id}` | torneo (nivel, inscripcion, cierre de inscripcion, inscritos) |
| `tournaments/{id}/groups/{id}` | grupo todos-contra-todos de un torneo (jugadores, tabla de posiciones) |
| `tournaments/{id}/matches/{id}` | partido de un grupo (jugadores, resultado) |

Las reglas de seguridad (`firestore.rules`) impiden que un usuario escriba
directamente su rol, su suscripcion o el resultado de un pago: todo eso lo
escribe el backend con el Admin SDK despues de validar la logica de negocio.

## Puesta en marcha

### 1. Proyecto Firebase
El proyecto ya existe: **`rd-tennis-academy`** (fijado en `.firebaserc`, y sus
claves web ya estan en `mobile/.env.example` / `admin/.env.example`). Si todavia
no hiciste estos pasos en la consola (https://console.firebase.google.com),
hacelos antes de desplegar:
1. **Authentication** → Sign-in method → habilita **Correo/Contrasena**.
2. **Firestore Database** → Crear base de datos → modo produccion → region
   **southamerica-east1** (ya no se puede cambiar si la creaste en otra region).
3. Plan **Blaze** (pago por uso) → requerido para desplegar las Cloud Functions.

Despues, en tu computadora: `npm install -g firebase-tools`, `firebase login`,
y dentro de `tennis-academy-app/` corre `firebase use rd-tennis-academy` (con
`.firebaserc` ya deberia seleccionarse solo).

### 2. Backend (`functions/`)
```bash
cd tennis-academy-app/functions
npm install
cp .env.example .env   # completa MERCADOPAGO_ACCESS_TOKEN con tu token TEST-... de prueba
npm run build
firebase deploy --only functions,firestore:rules,firestore:indexes
```
Despues del primer deploy, copia las URLs publicas de las funciones
`mercadoPagoWebhook` y `paymentReturn` que imprime la CLI y pegalas en
`functions/.env` como `MERCADOPAGO_NOTIFICATION_URL` y `MERCADOPAGO_RETURN_URL`
respectivamente, luego vuelve a desplegar (`firebase deploy --only functions`).

Cuando quieras cobrar de verdad, cambia `MERCADOPAGO_ACCESS_TOKEN` por tu
token de produccion `APP_USR-...` (lo encuentras en tu panel de
desarrolladores de Mercado Pago, en Credenciales de produccion).

### 3. App movil (`mobile/`)
```bash
cd tennis-academy-app/mobile
npm install
cp .env.example .env   # completa con la config web de tu proyecto Firebase
npx expo start
```
Prueba con Expo Go escaneando el QR, o en un emulador Android/iOS.

### 4. Panel de administracion (`admin/`)
App web separada (no se instala en el celular) para el equipo de la academia.
```bash
cd tennis-academy-app/admin
npm install
cp .env.example .env   # misma config web de Firebase que usaste en mobile/.env
npm run dev             # abre http://localhost:5173
```
Menu lateral colapsable (se puede achicar a solo iconos con el boton ◀/▶):
- **Clases** → submenu *Clases grupales* (`trainingGroups`), *Clases particulares* (`classSlots`) y *Paquetes de clases* (`classPackages`): crear, editar, cancelar o eliminar clases/grupos asignando un profesor del directorio, y administrar el catalogo de paquetes (cantidad de clases, precio, dias de validez) que los alumnos compran desde la app y despues van agendando -- eligiendo dia y horario entre las clases particulares abiertas -- hasta gastar sus creditos.
- **Profesores** (sin submenu): alta/edicion/baja del directorio de profesores -- nombre, foto, contacto, especialidad (particulares/grupales/ambas), activo/inactivo, y su sueldo fijo mensual + lo que se le paga por clase particular dictada y por grupo asignado (usado por "Honorarios profesores").
- **Tienda**: dispara el scraper de Mercado Libre por termino de busqueda, permite quitar un producto mal traido, y cargar/editar el link de afiliado de cada producto (el boton "Comprar" de la app usa ese link en vez de cobrar nada).
- **Descuentos exclusivos**: alta/edicion/baja de marcas afiliadas (nombre, codigo, % de descuento, y opcionalmente un sitio web que muestra un boton "Visitar tienda" en la app -- pensado para el sponsor unico de la academia, sin QR ni validacion de codigos).
- **Reservas**: listado de todas las reservas con alumno, clase y estado; permite cancelar la reserva de cualquier alumno (por ejemplo, si avisa por telefono).
- **Pagos**: listado de todos los pagos (Mercado Pago) con alumno, concepto y estado; un pago aprobado se puede reembolsar con un boton -- Mercado Pago devuelve el dinero al medio de pago original y la app libera el cupo, la membresia de grupo o la suscripcion segun corresponda. Solo una cuenta `role: "admin"` ve el boton de reembolso.
- **Torneos**: crear un torneo (nivel, inscripcion, cierre de inscripcion, cupo maximo opcional, cantidad de jugadores por grupo); el alumno se anota y paga la inscripcion desde la app. Cuando cierra el plazo, un boton "Generar grupos" reparte a los inscritos confirmados en grupos todos-contra-todos lo mas parejos posible y crea los partidos de cada grupo. Desde el detalle de cada torneo se carga el resultado de cada partido (sets ganados por cada jugador) y la tabla de posiciones se recalcula sola.
- **Finanzas** → submenu:
  - *Gastos*: calculadora de canchas mensuales (precio x cancha, canchas a usar, dias del mes) que arma el gasto automaticamente, mas una planilla general de gastos por categoria (canchas, cuerdas, pelotas, sueldos, adicionales, otro).
  - *Honorarios profesores*: por mes, calcula cuanto se le debe a cada profesor (sueldo fijo + clases particulares dictadas ese mes x su tarifa + grupos asignados x su tarifa mensual).
  - *Asistencia*: marca dia a dia que alumnos asistieron a cada clase particular o grupal; para los grupos tambien muestra cuantas clases tomo cada alumno en el mes (util si se cobra por asistencia en vez de mensualidad fija).
  - *Reporte mensual*: resumen de gastos + honorarios del mes elegido, con una recomendacion automatica de en que categoria conviene gastar menos, y un boton para descargar todo en un Excel (.xlsx) con una hoja por seccion.

Solo puede entrar una cuenta cuyo documento `users/{uid}` tenga `role: "admin"` o
`role: "coach"` -- cualquier otra cuenta ve un mensaje de "No autorizado" al
iniciar sesion.

Para publicarlo (Firebase Hosting, gratis para este tamano de trafico):
```bash
npm run build
cd ..
firebase deploy --only hosting:admin
```

### 5. Version web de la app (para "Agregar a inicio" sin pasar por ninguna tienda)
Ademas del APK/IPA, la misma app se puede exportar a web y publicarla en Firebase
Hosting -- cualquiera entra con el link desde Safari/Chrome y la puede "agregar a la
pantalla de inicio" como si fuera una app (icono propio, sin la barra del navegador),
sin pasar por Google Play ni por Apple. Es ideal para iPhone, donde instalar el APK no
es una opcion y la alternativa (TestFlight) requiere pagar la cuenta de Apple Developer.

**Una sola vez**, crea el sitio de Hosting para la web app (el nombre tiene que ser
unico en todo Firebase; si "rd-tennis-academy-app" ya esta tomado, elegi otro y
actualiza `WEB_APP_URL` en `functions/.env` y los targets de `.firebaserc` con el mismo
nombre):
```bash
firebase hosting:sites:create rd-tennis-academy-app
firebase target:apply hosting admin rd-tennis-academy
firebase target:apply hosting app rd-tennis-academy-app
```
Completa `WEB_APP_URL` en `functions/.env` (ver `.env.example`) con la URL de ese sitio
(`https://rd-tennis-academy-app.web.app` si usaste el nombre sugerido) y volve a
desplegar las functions (`firebase deploy --only functions`) para que
`paymentReturn` sepa mandar de vuelta a la web app a quien paga desde el navegador.

Despues, para compilar y publicar la web app:
```bash
cd tennis-academy-app/mobile
npm install
cp .env.example .env   # misma config que usaste para el resto de mobile/
npm run build:web      # exporta a mobile/dist/ y le agrega los meta tags de iOS
cd ..
firebase deploy --only hosting:app
```
El pago (Mercado Pago) funciona igual que en la app nativa, pero sin WebView: se
redirige la pestana entera al checkout y, al volver, la propia web app retoma la
confirmacion (`WebPaymentReturnListener`). Lo unico que no tiene esta version es
`react-native-webview`, que no existe en web -- Metro resuelve solo el archivo
`PaymentCheckoutScreen.web.tsx` en vez de `.native.tsx` gracias al sufijo de archivo.

Para "agregar a inicio": en iPhone, abrir el link en **Safari** (no funciona desde
Chrome en iOS) → boton de Compartir → "Agregar a inicio". En Android, Chrome ofrece
"Instalar app" o "Agregar a pantalla de inicio" solo.

### 6. Generar el APK/IPA descargable
Este proyecto usa [EAS Build](https://docs.expo.dev/build/introduction/), que
compila en la nube de Expo (no requiere Android Studio/Xcode instalados):
```bash
npm install -g eas-cli
eas login
eas build:configure         # crea tu projectId de EAS y lo guarda en app.json
eas build --platform android --profile production   # genera el APK/AAB
```
El comando entrega un link de descarga directa del APK al terminar. Para iOS
se necesita una cuenta de Apple Developer.

### 7. Actualizaciones automaticas (sin generar un APK nuevo cada vez)
La mayoria de los cambios (pantallas nuevas, ajustes de estilo, arreglos, logica
de Firebase) son solo JavaScript -- no hace falta volver a compilar un APK para
esos. El proyecto ya tiene configurado [EAS Update](https://docs.expo.dev/eas-update/introduction/)
(`expo-updates` instalado, `runtimeVersion.policy: "fingerprint"` y `updates.url`
en `app.json`, `channel` por perfil en `eas.json`), y la app revisa sola si hay una
actualizacion apenas arranca (`src/hooks/useAutoUpdate.ts`) -- si hay una la baja y
se reinicia sola, sin que el alumno tenga que hacer nada.

Para que quede andando necesitas, **una sola vez**:
1. Completar `updates.url` en `app.json` con tu `projectId` real (la misma que ya
   tenes en `extra.eas.projectId` -- son el mismo numero, en dos lugares distintos
   porque `git pull` solo sabe restaurar el que ya tenias de antes, no el campo
   nuevo).
2. Generar un APK nuevo (`eas build --platform android --profile production`) --
   este es el que "activa" expo-updates en el telefono; los APKs que ya repartiste
   antes no lo tienen y van a seguir sin recibir actualizaciones.

De ahi en adelante, para un cambio que sea solo codigo (no agrego un paquete nativo
nuevo ni toco la config nativa de `app.json`):
```bash
cd tennis-academy-app/mobile
eas update --branch production --message "Lo que cambiaste"
```
Los alumnos la reciben la proxima vez que abren la app, sin instalar nada.

**Cuando SI hace falta un APK nuevo** (`eas build` de nuevo, no alcanza con
`eas update`): agregaste una libreria con codigo nativo (como pasaba con
`expo-font`/`expo-splash-screen`/`@expo/vector-icons` en este mismo cambio), o
tocaste algo nativo de `app.json` (icono, permisos, el `package`/`bundleIdentifier`,
etc). Gracias al `runtimeVersion.policy: "fingerprint"`, si te equivocas y
publicas un `eas update` que en realidad necesitaba un APK nuevo, no pasa nada
grave: los telefonos que tienen la version vieja simplemente no reciben ese
update (siguen andando con lo que ya tenian) en vez de romperse.

### 8. Primer usuario administrador
El panel de administracion y la app movil dependen de que exista al menos un
usuario con `role: "admin"`. Para crear el primero:
1. Registrate normalmente desde la app movil (queda con `role: "student"`).
2. Desde la consola de Firestore, edita ese documento en `users/{tuUid}` y
   cambia `role` a `"admin"`.
3. Ya puedes entrar con ese mismo correo al panel de administracion (`admin/`)
   y crear ahi a los profesores, clases, grupos, marcas afiliadas, etc.

## Notas importantes

- **Version web**: cubre el flujo principal (login, reservar/pagar, suscripcion,
  torneos, perfil) porque React Navigation y el SDK de Firebase para web ya andan
  igual sin cambios. No se probo a fondo cada pantalla en un navegador real -- si
  algo se ve raro en web, lo mas probable es un detalle de estilos (RN usa flexbox
  por defecto en todos lados, pero no todos los estilos de React Native tienen un
  equivalente exacto en CSS) y no un error de logica.
- **Scraping de Mercado Libre**: es el mismo metodo (parsear el HTML publico
  de resultados de busqueda) que se uso en el proyecto anterior. Es fragil por
  naturaleza -- si Mercado Libre cambia su HTML, `scrapeSearch` en
  `functions/src/scraper.ts` dejara de encontrar productos y hay que ajustar
  los selectores. Ademas, los Terminos de Servicio de Mercado Libre restringen
  el scraping automatizado; si esto se usa en produccion a gran escala, migrar
  a su [API oficial](https://developers.mercadolibre.com.ar) es mas robusto y
  evita bloqueos de IP.
- **Mercado Pago**: mientras uses un token `TEST-...`, todo corre en modo
  prueba (sin cobros reales). La confirmacion real del pago llega por el
  webhook `mercadoPagoWebhook` -- un aviso servidor-a-servidor que Mercado
  Pago envia de forma independiente del navegador del usuario -- nunca se
  confia en que el celular vuelva a abrir la app ni en lo que dice haber
  pagado; el monto real se calcula siempre en el servidor a partir del precio
  guardado en Firestore, y el webhook descarta notificaciones repetidas de un
  pago que ya fue procesado.
- **Cupos "en espera"**: al reservar una clase o anotarse a un grupo, el cupo
  queda retenido por 15 minutos mientras se completa el pago (`pendingHolds` /
  `pendingMemberIds`). Un job programado (`releaseExpiredHolds`) libera esos
  cupos si el usuario abandona el pago sin completarlo.
- **Lista de espera**: si una clase o grupo esta lleno, en vez de rechazar la
  reserva la app anota al alumno en `waitlist`. Cuando se libera un cupo --
  alguien cancela, deja el grupo, su pago falla, se le reembolsa, o su
  retencion de 15 minutos vence sin pagar -- automaticamente se le da el
  cupo a quien esta primero en la lista de espera: para una clase se le crea
  una reserva "pendiente de pago" (visible en "Mis clases" con otros 15
  minutos para pagar); para un grupo pasa a `pendingMemberIds` (visible como
  "Pagar ahora" en la pantalla de grupos). Nadie se entera por notificacion
  push (no hay ese sistema todavia) -- tiene que volver a abrir la app.
- Los planes de suscripcion (Basico/Plus/Pro, precio y % de descuento) estan
  definidos en `functions/src/subscriptions.ts` y en
  `mobile/src/screens/subscription/SubscriptionScreen.tsx`, no en Firestore.
  Si se quiere editarlos desde el panel de administracion sin redeployar
  codigo, ese es el siguiente paso natural.
- **Cambio de plan con prorrateo**: un alumno con suscripcion activa puede
  tocar otro plan directamente (sin cancelar primero). Se cobra el nuevo plan
  y se acredita el plan viejo, ambos solo por los dias que quedan hasta la
  renovacion -- nunca se cobra ni se acredita de mas por dias ya usados. Si
  el resultado es 0 o negativo (tipicamente al bajar de plan), el cambio es
  gratis e inmediato; si hay que cobrar una diferencia (tipicamente al subir
  de plan), se abre el checkout de Mercado Pago por ese monto y el cambio se
  aplica recien cuando el pago se confirma. La fecha de renovacion no cambia.
