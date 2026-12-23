# Neón Gonz POS — Frontend (React)

Punto de venta de Neón Gonz (letreros de neón): clientes, productos, cotizaciones/órdenes, pagos y
entregas. Consume la API Laravel de `../neongonz-pos` (ver su `CLAUDE.md` para reglas de negocio,
modelo de datos y endpoints). La API está en otro origen: `VITE_API_URL=http://localhost:8000/api`.

Textos de la UI, comentarios y nombres de pruebas en **español**. En la UI se dice "orden"
(antes "cotización"; aún queda "cotización" en código, el PDF y la API).

## Stack

React 19 · Vite 8 · JavaScript (sin TypeScript; alias `@/` → `src/`) · Tailwind CSS 4 · shadcn/ui
sobre **Base UI** (`@base-ui/react`, no Radix) · React Router 7 · TanStack Query 5 · axios ·
react-hook-form + zod 4 · zustand (sesión) · sonner (toasts) · date-fns + react-day-picker ·
lucide-react · vite-plugin-pwa · Vitest 5 + Testing Library (jsdom) · pnpm.

## Comandos

```bash
pnpm dev                 # http://localhost:5173 (el backend: php artisan serve en ../neongonz-pos)
pnpm test:run            # todas las pruebas una vez (pnpm test = modo watch)
pnpm test:run src/pages/Orders/OrderDetail.test.jsx
pnpm build
npx eslint src/archivo.jsx   # lint de lo que tocaste
```

`eslint src` ya tiene errores preexistentes en `src/components/ui/*`, `hooks/use-mobile.js`,
y `pages/NotFound.jsx`; no los arregles salvo que se pida. Prettier: 4 espacios,
comillas simples, `;`, `trailingComma: es5`.

## Estructura

```
src/
  App.jsx               Rutas: GuestRoute (login, register) y ProtectedRoute + AppLayout
  api/                  Hooks de React Query por recurso
    resource.js         createResource(key, path): useList/useOne/useSave/usePatch/useDelete
                        (customersApi, productsApi, categoriesApi, unitsApi)
    orders.js           ordersApi, useOrdersPage, estados, métodos de pago, pagos, downloadInvoice
    products.js, stations.js
  components/           Compartidos: DatePicker/DateTimePicker, FormDialog, ConfirmDialog,
                        ListState, PageHeader, RowActions, SearchInput, StationCombobox, LinkButton
  components/ui/        Generados por shadcn (no editar a mano salvo necesidad)
  lib/                  api.js (axios), errors.js, format.js, download.js, utils.js (cn)
  pages/                Una carpeta por sección; pruebas y fixtures junto a cada página
    Sales/              Nueva orden: NewOrderForm, orderSchema.js (zod + cálculos), DeliveryFields
    Orders/             Historial, detalle, PaymentDialog, DeliveryDialog, ItemDialog,
                        SettleStatusDialog, balance.js, orderItems.js
    Customers/, Products/ (productos, categorías, unidades, foto)
    Dashboard/          Inicio (`/`): indicadores, gráficas (charts.jsx, HTML sin librería) y listas
  store/auth.js         zustand persistido en localStorage ('auth'): user, token
  test/                 setup.js y utils.jsx (helpers de prueba)
```

Sidebar (`components/layout/AppSidebar.jsx`, arreglo `sections`): clic en una sección con subdivisiones abre
su índice (`index` o `base`) y la despliega; la flecha solo pliega/despliega. Al entrar a una sección
por cualquier ruta se despliega sola.

Rutas: `/`, `/orders` (historial, índice de "Punto de venta"), `/orders/new` (nueva orden), `/orders/:id`
(detalle; las viejas `/sales/*` redirigen ahí), `/products`
(`new`, `:id/edit`, `categories`, `units`), `/customers` (`new`, `:id/edit`), `/login`, `/register`.

## Convenciones

- **Peticiones:** siempre con `api` de `@/lib/api` (agrega `Bearer` del store; un 401, o un 403 con
  `code: "inactive_user"` porque la cuenta no está autorizada en la BD, cierra la sesión).
- **Cuentas autorizadas:** el backend solo deja entrar a usuarios con `users.is_active` (se activa a
  mano en la BD). `Register` ya no inicia sesión: regresa a `/login` con `state.notice` (el mensaje del
  servidor) y `Login` lo muestra. Datos del servidor con React Query; las llaves empiezan con el nombre del recurso
  (`['orders', ...]`) para invalidar todo de un golpe.
- **Formularios:** react-hook-form + `zodResolver`. Componentes controlados (Select, Combobox,
  Switch, DatePicker) van con `<Controller>`. Errores 422 de Laravel con
  `applyServerErrors(error, setError)` (las llaves `items.0.product_id` coinciden con los campos);
  otros errores con `toast.error(errorMessage(error))`.
- **UI:** componentes de `@/components/ui` con la estructura `Field`/`FieldLabel`/`FieldError`.
  Base UI usa la prop `render` en lugar de `asChild` (p. ej. `<PopoverTrigger render={<Button />}>`).
  En código propio `cn` se importa de `@/lib/utils`; los archivos de `ui/` usan el paquete `cn`.
- **Fechas:** usar `DatePicker` (valor `YYYY-MM-DD`) y `DateTimePicker` (`YYYY-MM-DDTHH:mm`) de
  `@/components/DatePicker`, no `<input type="date">`. Mostrar con `formatDate`/`formatDateTime` de
  `@/lib/format` (evitan el desfase de zona horaria). Hoy: `todayYmd()`.
- **Buscar clientes:** `matchesCustomer(query, customer)` de `@/lib/format` (listado de clientes y
  combobox de Nueva orden, con la prop `filter` de Base UI). Cada palabra debe estar en nombre, correo
  o teléfono; si la búsqueda parece teléfono, compara solo dígitos ("55 1234-56" ↔ "5512345678").
  Sin distinguir mayúsculas ni tildes ("jose" ↔ "José"). El historial busca en el servidor
  (`Order::scopeMatching`): folio, o cada palabra en el cliente o en las partidas (producto o notas).
- **Teléfono de clientes:** `CustomerForm` lo manda como lo guarda el backend con `normalizePhone`
  (`@/lib/format`): solo dígitos, los últimos 10 (descarta `+52`); menos de 10 no se envía. Es único:
  si ya lo tiene otro cliente, el 422 del servidor se muestra en el campo.
- **Dinero:** `money`/`formatMoney` de `@/lib/format` (es-MX, MXN). Los montos llegan como string
  (`"1500.00"`). Los saldos se comparan en centavos (`toCents` en `pages/Orders/balance.js`).
- **Productos por medidas:** los de unidad m² (`SQUARE_METER_SYMBOL` en `api/products.js`). No se
  captura: el backend manda `requires_dimensions` calculado de la unidad; `ProductForm` solo muestra
  un aviso al elegir m² y `ProductsList` los marca "Por medidas". Al elegir el producto en `NewOrderForm` se copia a la partida
  (`items.N.requires_dimensions`): si es true se muestran y exigen ancho y alto (cm) y el precio es
  por m²; si no, se ocultan, no se envían y se cobra cantidad × precio. `chargedByArea(item)` decide
  el cálculo; `hasDimensions(item)` sirve para partidas guardadas (las que no van por medidas tienen 0).
- **Cálculos de la orden** (`pages/Sales/orderSchema.js`) replican los del servidor: subtotal por m²
  si el producto va por medidas y hay ancho y alto (cm), **redondeado hacia arriba al múltiplo de $5**
  (`PRICE_STEP`, `roundUpToStep`; primero a centavos: 149.99 → 150, 151 → 155), `MAX_MONEY`, cuota de entrega (`DELIVERY_FEE` $25 por debajo de
  `DELIVERY_FEE_BELOW` $500). El servidor manda; si cambian allá, cambiar aquí también.
- **Estado al crear una orden** (`ORDER_STATUS` y `allowedStatusIds` en `orderSchema.js`, igual que
  `OrderStatus::allowedOnCreate`): sin anticipo queda fija en 1 "Pendiente de pago" (el selector se
  deshabilita); con anticipo solo 2 Por confirmar diseño, 3 En proceso, 4 Lista para entrega o
  5 Finalizada. Al activar o quitar el anticipo, `NewOrderForm` cambia al primer estado permitido.
  Al editar desde el detalle se puede elegir cualquier estado.
- **Agregar, editar y quitar productos en el detalle** (`OrderDetail` › `ItemsCard`): "Agregar
  producto" abre `ItemDialog` (mismo `orderItemSchema` que Nueva orden, incluidas las medidas); cada
  partida tiene "Editar" (lápiz: el mismo `ItemDialog` con `item`) y "Quitar" con confirmación
  (deshabilitado si es la única). Todos usan `useSaveOrderItems`: `POST /orders/{id}` multipart con
  `_method=PATCH` y la **lista completa** de partidas (`orderItems.js`: las guardadas se reenvían tal
  cual con su `id`; la editada con su `id` y los valores nuevos; la que falta se elimina). Al editar:
  si conserva su producto se cobra como se guardó (con medidas solo si las tiene, igual que
  `UpdateOrderRequest::itemByArea`) y al regresar a ese producto se recuperan sus valores; si cambia,
  se usan el precio y las medidas del nuevo. Se ofrece su producto aunque esté desactivado. El archivo
  de arte se conserva si no se sube otro. El servidor recalcula total y cuota y regenera el PDF.
  Errores 422 `items.N.*` de esa partida van a su campo; los demás (p. ej. `total` menor que lo
  pagado) a un toast.
- **Eliminar órdenes:** botón "Eliminar" en el detalle y opción en el menú "⋯" de cada fila del
  historial; ambos usan `DeleteOrderDialog` (confirmación) y `useDeleteOrder` (recarga las órdenes
  menos el detalle eliminado, para no pedirlo y recibir 404). También se pueden eliminar con pagos:
  el backend los borra con la orden y la confirmación avisa cuánto se había pagado.
  Tras eliminar desde el detalle se regresa a `/orders`.
- **Estado al liquidar:** si un pago (nuevo o editado) deja el saldo en 0 y había saldo,
  `PaymentDialog` llama a `onSettled` y `SettleStatusDialog` ("Orden liquidada") pregunta el estado:
  2 a 5 (`allowedStatusIds(true)`), preseleccionando el actual si está ahí o "Por confirmar diseño".
  Guarda con `PATCH /orders/{id}`; "Cancelar" lo deja como está. El modal es solo del frontend, pero
  el servidor rechaza (422) poner en 1 "Pendiente de pago" una orden pagada; por eso el selector de
  estado del detalle deshabilita esa opción cuando `orderBalance(order).isPaid`.
- **Inicio (dashboard):** `useDashboard` (`api/dashboard.js`) pide `GET /dashboard?date=` con
  `todayYmd()` (el servidor está en UTC) y recarga cada minuto. Gráficas en `pages/Dashboard/charts.jsx`
  (`DailyChart` columnas por día con tooltip y vista de tabla; `BarList` barras horizontales). Color de
  la serie: `bg-viz-1` (`--viz-1` en `index.css`, con su paso para modo oscuro, validado con la guía
  de dataviz); los textos van en colores de texto, nunca en el de la serie.
- **Archivos:** las órdenes con archivos de arte se mandan como multipart (`toFormData`). Para editar
  con archivos se usa `POST` + `_method=PUT`, porque PHP no lee archivos en PUT (ver la foto en
  `api/products.js`). El PDF se descarga con `downloadInvoice(id)`, que toma
  el nombre del header `Content-Disposition` (el backend lo expone por CORS) y si no, usa
  `cotizacion-{id}.pdf`.

## Pruebas

- Vitest sin `globals`: importar `describe/it/expect/vi` de `vitest`.
- Se mockea axios por módulo: `vi.mock('@/lib/api', () => ({ api }))` con `api.get/post/...` como
  `vi.fn()`; `fakeGet({ '/ruta': datos | (params) => datos })` responde 404 a lo que no esté.
- `renderRoute(<Página />, { path, url })` monta con router, React Query (sin reintentos) y Toaster;
  `screen.getByTestId('location')` tiene la URL actual.
- `pickDate(user, trigger, 'YYYY-MM-DD', 'HH:mm'?)` elige una fecha en DatePicker/DateTimePicker.
- Los popovers y listas de Base UI se renderizan en portal: buscarlos con `screen`, no con
  `within(dialog)`.
- Fixtures por sección en `pages/*/fixtures.js`.

## Pendientes y notas

- `--brand` en `src/index.css` es un color placeholder (igual que `BUSINESS_BRAND_COLOR` del PDF).
- `README.md` es todavía la plantilla de Vite.
- `msw` está instalado pero las pruebas no lo usan (mockean `@/lib/api`).
- PWA con `registerType: 'prompt'` (`registerSW` en `main.jsx`); `dev-dist/` se regenera en dev.
