# Consola visual de Uptime Aurora

[Volver al README](../README.md)

La consola es un **cliente de solo lectura** para una instancia de Aurora que ya está en ejecución. Pide usuario y contraseña, muestra los monitores configurados en el servidor y permite recorrerlos desde una terminal local o una sesión SSH. El panel web sigue disponible.

![Consola de Aurora con datos de ejemplo](assets/aurora-console.svg)

*Captura ilustrativa con servicios y métricas de ejemplo. Al ejecutar la consola se muestran los datos reales de tu servidor.*

## Antes de empezar

- Python 3.10 o superior y una terminal interactiva: Windows Terminal/PowerShell, Bash o una terminal SSH.
- Un servidor Aurora en ejecución y una cuenta activa creada desde el panel web. Una cuenta normal es suficiente para consultar los monitores; no se necesita ser administrador.
- Tamaño mínimo recomendado: 80 columnas por 24 filas. Con 120 × 40 se muestran cómodamente la tabla y el detalle en paralelo.

La consola **no arranca el backend ni ejecuta comprobaciones propias**. Consulta la configuración y los estados de la API existente. Puede ejecutarse en el mismo equipo o en otro que tenga acceso al servidor.

## Instalación

Desde una copia del repositorio y con tu entorno virtual disponible, instala solo las dependencias opcionales de consola:

```bash
# Linux, con venv activo
python -m pip install -r requirements-console.txt
python console.py --url http://127.0.0.1:3001
```

```powershell
# Windows
.\venv\Scripts\python.exe -m pip install -r requirements-console.txt
.\venv\Scripts\python.exe console.py --url http://127.0.0.1:3001
```

Si la usas en otro equipo y aún no existe un entorno, créalo primero con `python3 -m venv venv` (Linux) o `py -3 -m venv venv` (Windows). Para usar **solo el cliente** no necesitas instalar `requirements.txt`, crear `.env` ni copiar la base de datos.

Si el backend también se ejecuta en terminal, mantenlo abierto con `python run.py` en una primera terminal y abre la consola en una segunda. Si está en Docker o como servicio, basta con que responda su API.

## Servidor remoto e intervalo

```bash
python console.py --url https://aurora.example.com --refresh 15
```

Utiliza la URL del **backend**, no la landing de GitHub Pages ni la ruta `/docs`. Se admiten prefijos, por ejemplo `https://example.com/aurora`, si el proxy publica la API allí. Para servidores remotos utiliza HTTPS; la verificación de certificados está activada y las redirecciones no se siguen al enviar credenciales.

La opción `--refresh` acepta de 3 a 300 segundos; por defecto realiza una lectura cada 10 segundos. Este intervalo solo controla la consola, no cambia los intervalos de los monitores. También puedes definir la URL en `AURORA_URL`; `--url` tiene prioridad. No hay opciones para guardar o pasar la contraseña por la línea de comandos.

## Inicio de sesión

1. Revisa la dirección del servidor que aparece en la pantalla.
2. Escribe tu usuario; pulsa Enter para pasar a la contraseña.
3. Escribe la contraseña oculta y pulsa Enter o «Iniciar sesión».

La contraseña se vacía del campo al enviarla. El token solo vive en memoria; no se guardan credenciales en archivos. Al cerrar sesión o salir se descarta. Si la sesión expira o el servidor revoca el acceso, la consola vacía sus datos y vuelve al acceso. No crea cuentas ni evita los permisos del servidor.

## Cómo leer la pantalla

| Color | Significado |
|---|---|
| Verde | Servicio operativo o comprobación correcta. |
| Amarillo/ámbar | Estado pendiente o comprobación pendiente; se utiliza también para avisos de disponibilidad o SSL según los umbrales del panel web. |
| Rojo | Servicio caído o comprobación fallida; certificado expirado. |
| Gris | Monitor pausado o dato no disponible. |
| Cian | Identidad de Aurora, navegación y foco; no indica la salud del servicio. |

La paleta semántica utiliza los mismos colores de estado que la interfaz web. Los textos acompañan siempre al color, y la aplicación respeta `NO_COLOR` si tu terminal lo tiene configurado.

La tabla prioriza caídos y pendientes; después muestra operativos y pausados. El detalle incluye destino, última latencia, disponibilidad de 24 h y 30 días, certificado SSL, intervalo, último check, región, etiquetas y hasta 30 comprobaciones recientes. Los datos sin historial se muestran sin inventar métricas. Las horas corresponden a la zona local del equipo donde ejecutas la consola.

El estado de conexión del pie se refiere a la **API**, no al estado de los servicios. Si se pierde la conexión, se conserva la última lectura con una advertencia visible y su hora, y se reintenta automáticamente. No se presenta como una lectura actualizada.

## Teclado

| Tecla | Acción |
|---|---|
| Flechas ↑/↓ | Seleccionar un monitor en la tabla. |
| Enter en la tabla | Enfocar el detalle para recorrerlo. |
| Tab / Shift+Tab | Mover el foco entre controles, tabla y detalle. |
| Flechas, Page Up / Page Down | Desplazar el panel que tiene el foco. |
| `/` desde la tabla | Enfocar la búsqueda por nombre, destino o etiquetas. |
| Escape | Limpiar búsqueda y filtro; volver a la tabla. |
| Ctrl+R | Actualizar los datos. |
| Ctrl+L | Cerrar sesión. |
| Ctrl+Q | Salir. |

También puedes utilizar el filtro de estados y el ratón si tu terminal lo admite. En una terminal estrecha, el detalle aparece debajo de la tabla y se puede desplazar.

## Alcance y diseño

La implementación usa Textual y un cliente HTTP asíncrono. Solo realiza `POST /api/auth/login` y lecturas `GET /api/monitors`. No modifica monitores, usuarios, ajustes, alertas ni la base de datos, y no expone en pantalla cabeceras de autenticación, tokens Push ni parámetros de URL.

No reemplaza la creación y configuración de monitores en la web. La actualización es periódica mediante API, no un segundo motor de monitoreo ni una conexión WebSocket. Se evita solapar consultas y se mantienen separados los cambios de sesión para que una lectura antigua no repueble la pantalla tras cerrar sesión.

Las dependencias de consola son opcionales para producción y se incluyen en `requirements-dev.txt` para ejecutar sus pruebas. La versión mostrada en la sesión es la que informa el servidor conectado.

## Problemas frecuentes

- **No conecta:** confirma que `--url` apunta a una instancia en ejecución y que `/api/health` responde desde ese equipo.
- **Usuario o contraseña incorrectos:** usa una cuenta activa del mismo servidor; no existe una cuenta exclusiva de consola.
- **Demasiados intentos:** espera antes de volver a enviar el acceso; el cliente respeta el rechazo de la API y no repite automáticamente las contraseñas.
- **Sin monitores:** créalos en el panel web o comprueba que estás conectado al servidor correcto.
- **Texto sin colores:** revisa si `NO_COLOR` está definido y si tu terminal admite color. Los estados siguen teniendo etiquetas legibles.
- **Vista muy apretada:** amplía la terminal a 120 × 40 o utiliza Tab/Enter para recorrer los paneles.
