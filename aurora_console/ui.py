"""Keyboard-first, read-only monitoring interface."""

from datetime import datetime, timezone
from typing import ClassVar

from rich.text import Text
from textual import on, work
from textual.app import App, ComposeResult
from textual.binding import Binding
from textual.containers import Horizontal, Vertical, VerticalScroll
from textual.screen import Screen
from textual.theme import Theme
from textual.widgets import (
    Button,
    DataTable,
    Footer,
    Header,
    Input,
    Label,
    Select,
    Static,
)

from .api import AuroraClient, ConsoleError, Monitor, SessionExpired

# Same semantic palette as app/static/css/style.css (web status indicators).
UP = "#10b981"
DOWN = "#ef4444"
PENDING = "#f59e0b"
PAUSED = "#6b7280"
PRIMARY = "#06b6d4"
MUTED = "#9ca3af"
STATES = {
    0: ("Caído", DOWN),
    1: ("Operativo", UP),
    2: ("Pendiente", PENDING),
    3: ("Pausado", MUTED),
}
HEARTBEAT_COLORS = {0: DOWN, 1: UP, 2: PENDING, 3: PAUSED}
ORDER = {0: 0, 2: 1, 1: 2, 3: 3}


def value(number, suffix="", digits=1):
    return "—" if number is None else f"{number:.{digits}f}{suffix}"


class LoginScreen(Screen):
    def compose(self) -> ComposeResult:
        yield Header()
        with VerticalScroll(id="login-scroll"), Vertical(id="login-panel"):
            yield Label("Uptime Aurora", id="login-brand")
            yield Static("Observa tus servicios desde la terminal.", id="login-caption")
            yield Static(Text(self.app.api.url), id="login-server")
            yield Label("Usuario", classes="field-label")
            yield Input(
                id="username", placeholder="Tu usuario de Aurora", max_length=50
            )
            yield Label("Contraseña", classes="field-label")
            yield Input(
                id="password",
                password=True,
                placeholder="Tu contraseña",
                max_length=100,
            )
            yield Button("Iniciar sesión", id="login-button", variant="primary")
            yield Static(self.app.login_message, id="login-error", markup=False)
            yield Static("Solo lectura. Usa tu cuenta del panel web.", id="login-note")
        yield Footer()

    def on_mount(self):
        self.query_one("#username", Input).focus()

    @on(Input.Submitted, "#username")
    def username_submitted(self):
        self.query_one("#password", Input).focus()

    @on(Input.Submitted, "#password")
    @on(Button.Pressed, "#login-button")
    def submit_login(self):
        if self.query_one("#login-button", Button).disabled:
            return
        username = self.query_one("#username", Input).value.strip()
        password_field = self.query_one("#password", Input)
        password = password_field.value
        if not username or not password:
            self.query_one("#login-error", Static).update(
                "Escribe tu usuario y contraseña."
            )
            return
        password_field.value = ""
        self.query_one("#login-button", Button).disabled = True
        self.query_one("#login-error", Static).update("Verificando acceso…")
        self.authenticate(username, password)

    @work(exclusive=True, group="login")
    async def authenticate(self, username, password):
        try:
            await self.app.api.login(username, password)
        except ConsoleError as error:
            self.query_one("#login-error", Static).update(str(error))
            self.query_one("#password", Input).focus()
        else:
            self.app.call_later(self.app.open_dashboard)
        finally:
            password = ""
            if self.app.screen is self and self.query("#login-button"):
                self.query_one("#login-button", Button).disabled = False


class DashboardScreen(Screen):
    BINDINGS: ClassVar[list[Binding]] = [
        Binding("ctrl+r", "refresh", "Actualizar"),
        Binding("/", "search", "Buscar"),
        Binding("escape", "clear_search", "Limpiar"),
        Binding("ctrl+l", "logout", "Cerrar sesión"),
    ]

    def compose(self) -> ComposeResult:
        yield Header(show_clock=True)
        yield Static("Conectando…", id="session-line", markup=False)
        yield Static("Cargando los monitores configurados…", id="summary", markup=False)
        with Horizontal(id="toolbar"):
            yield Input(
                placeholder="Buscar por nombre, destino o etiquetas…", id="search"
            )
            yield Select(
                [
                    ("Todos los estados", "all"),
                    ("Caídos", "0"),
                    ("Operativos", "1"),
                    ("Pendientes", "2"),
                    ("Pausados", "3"),
                ],
                id="status-filter",
                value="all",
                allow_blank=False,
            )
        with Horizontal(id="monitor-content"):
            with Vertical(id="table-panel"):
                yield DataTable(
                    id="monitors",
                    cursor_type="row",
                    zebra_stripes=True,
                    cursor_foreground_priority="renderable",
                )
                yield Static("", id="empty", markup=False)
            with VerticalScroll(id="details"):
                yield Static("Selecciona un servicio", id="detail-title", markup=False)
                yield Static("Historial reciente", classes="detail-label")
                yield Static("", id="heartbeat")
                legend = Text()
                for label, color in (
                    ("Correcto ", UP),
                    ("Fallo ", DOWN),
                    ("Pendiente ", PENDING),
                    ("Pausado", MUTED),
                ):
                    legend.append(label, style=color)
                yield Static(legend, id="heartbeat-key")
                yield Static("", id="detail-body", markup=False)
        yield Static(
            "Esperando la primera lectura del servidor…", id="connection", markup=False
        )
        yield Footer()

    def on_mount(self):
        self._refreshing = False
        self._selected_id = None
        self._last_success = None
        table = self.query_one("#monitors", DataTable)
        table.add_columns("Estado", "Servicio", "Tipo", "Latencia", "Uptime 24 h")
        self.query_one("#session-line", Static).update(
            f"Solo lectura  |  {self.app.api.username}  |  Servidor v{self.app.api.version}  |  {self.app.api.url}"
        )
        self.resize_layout()
        self.set_interval(self.app.refresh_interval, self.refresh_monitors)
        self.refresh_monitors()
        table.focus()

    def on_resize(self):
        if self.is_mounted:
            self.resize_layout()

    def resize_layout(self):
        self.set_class(self.size.width < 100, "narrow")
        self.query_one("#monitor-content").set_class(self.size.width < 100, "compact")
        self.query_one("#toolbar").set_class(self.size.width < 70, "compact")

    def action_refresh(self):
        self.refresh_monitors()

    def action_search(self):
        self.query_one("#search", Input).focus()

    def action_clear_search(self):
        self.query_one("#search", Input).value = ""
        self.query_one("#status-filter", Select).value = "all"
        self.query_one("#monitors", DataTable).focus()

    async def action_logout(self):
        await self.app.logout()

    @on(Input.Changed, "#search")
    @on(Select.Changed, "#status-filter")
    def filter_changed(self):
        if self.is_mounted and hasattr(self, "_selected_id"):
            self.paint_monitors()

    @work(group="refresh")
    async def refresh_monitors(self):
        if self._refreshing or not self.app.api.authenticated:
            return
        self._refreshing = True
        epoch = self.app.session_epoch
        try:
            monitors = await self.app.api.monitors()
            if epoch != self.app.session_epoch or not self.is_mounted:
                return
            self.app.monitors = monitors
            self._last_success = (
                datetime.now(timezone.utc).astimezone().strftime("%H:%M:%S")
            )
            self.paint_monitors()
            connection = self.query_one("#connection", Static)
            connection.remove_class("stale")
            connection.update(
                f"Conectado · Última lectura {self._last_success} · Actualiza cada {self.app.refresh_interval} s · Horas locales"
            )
        except SessionExpired as error:
            if epoch == self.app.session_epoch:
                self.app.call_later(self.app.logout, str(error))
        except ConsoleError as error:
            if epoch == self.app.session_epoch and self.is_mounted:
                connection = self.query_one("#connection", Static)
                connection.add_class("stale")
                last = (
                    f"Última lectura {self._last_success}"
                    if self._last_success
                    else "Sin datos recibidos"
                )
                connection.update(
                    f"Datos sin actualizar · {last} · {error} Reintento automático."
                )
                if not self.app.monitors:
                    self.query_one("#empty", Static).update(
                        "No se pudo cargar la configuración. Comprueba la conexión o pulsa Ctrl+R."
                    )
        finally:
            self._refreshing = False

    def paint_monitors(self):
        monitors = self.app.monitors
        counts = {
            state: sum(item.status == state for item in monitors) for state in STATES
        }
        summary = Text(f"{len(monitors)} servicios", style="bold")
        for state, label in (
            (0, "caídos"),
            (2, "pendientes"),
            (1, "operativos"),
            (3, "pausados"),
        ):
            summary.append("  |  ", style=MUTED)
            summary.append(
                f"{counts[state]} {label}",
                style=STATES[state][1] if counts[state] else MUTED,
            )
        self.query_one("#summary", Static).update(summary)
        query = self.query_one("#search", Input).value.casefold().strip()
        state = self.query_one("#status-filter", Select).value
        visible = [
            item
            for item in monitors
            if (state == "all" or str(item.status) == state)
            and query in (item.name + " " + item.target + " " + item.tags).casefold()
        ]
        visible.sort(
            key=lambda item: (ORDER[item.status], item.name.casefold(), item.id)
        )
        table = self.query_one("#monitors", DataTable)
        table.clear()
        for item in visible:
            label, color = STATES[item.status]
            table.add_row(
                Text(label, style="bold " + color),
                Text(item.name),
                Text(item.type.upper()),
                value(item.latency, " ms"),
                value(item.uptime_24h, "%", 2),
                key=str(item.id),
            )
        ids = [item.id for item in visible]
        if self._selected_id not in ids:
            self._selected_id = ids[0] if ids else None
        if ids:
            table.move_cursor(row=ids.index(self._selected_id))
        empty = self.query_one("#empty", Static)
        empty.display = not visible
        empty.update(
            "No hay coincidencias. Cambia el filtro o pulsa Escape."
            if monitors
            else "No hay monitores configurados. Añádelos desde el panel web para verlos aquí."
        )
        self.paint_details()

    @on(DataTable.RowSelected, "#monitors")
    def show_detail(self):
        self.query_one("#details", VerticalScroll).focus()

    @on(DataTable.RowHighlighted, "#monitors")
    def row_highlighted(self, event):
        if event.row_key.value is not None:
            self._selected_id = int(event.row_key.value)
            self.paint_details()

    def paint_details(self):
        item = next(
            (item for item in self.app.monitors if item.id == self._selected_id), None
        )
        title = self.query_one("#detail-title", Static)
        body = self.query_one("#detail-body", Static)
        history = self.query_one("#heartbeat", Static)
        if item is None:
            title.update("Sin servicio seleccionado")
            body.update("Selecciona un monitor cuando esté disponible.")
            history.update("Sin historial")
            return
        label, color = STATES[item.status]
        title.update(Text(item.name, style="bold " + PRIMARY))
        text = Text()
        text.append(label + "\n\n", style="bold " + color)
        text.append(item.target + "\n\n")
        for key, content in (
            ("Tipo", item.type.upper()),
            ("Última latencia", value(item.latency, " ms")),
            ("Uptime 24 h", value(item.uptime_24h, "%", 2)),
            ("Uptime 30 d", value(item.uptime_30d, "%", 2)),
            (
                "Certificado SSL",
                value(item.ssl_days, " días", 0)
                if item.ssl_days is not None
                else "No disponible",
            ),
            ("Intervalo", value(item.interval, " s", 0)),
            ("Último check", item.last_check),
            ("Región", item.region or "Sin asignar"),
            ("Etiquetas", item.tags or "Sin etiquetas"),
        ):
            text.append(key + "\n", style=MUTED)
            style = ""
            if key == "Certificado SSL" and item.ssl_days is not None:
                style = (
                    DOWN if item.ssl_days < 0 else PENDING if item.ssl_days < 15 else UP
                )
            elif key in ("Uptime 24 h", "Uptime 30 d"):
                uptime = item.uptime_24h if key == "Uptime 24 h" else item.uptime_30d
                if uptime is not None:
                    style = UP if uptime >= 99 else PENDING if uptime >= 90 else DOWN
            text.append(content + "\n\n", style=style)
        body.update(text)
        bars = Text()
        for status in item.heartbeats[-30:]:
            bars.append("▮", style=HEARTBEAT_COLORS.get(status, PAUSED))
        history.update(bars if bars else "Sin historial recibido")


class AuroraConsole(App):
    TITLE = "Uptime Aurora · Consola"
    ENABLE_COMMAND_PALETTE = False
    BINDINGS: ClassVar[list[Binding]] = [
        Binding("ctrl+q", "quit", "Salir", priority=True)
    ]
    CSS = """
    Screen { background: $background; }
    Header { background: $panel; color: $primary; }
    Footer { background: $panel; }
    #login-scroll { align: center middle; }
    #login-panel { width: 62; max-width: 94%; height: auto; padding: 1 2; background: $surface; border: round $primary; }
    #login-brand { text-style: bold; color: $primary; }
    #login-caption { color: $text-muted; }
    #login-server { color: $primary; margin-bottom: 1; height: auto; }
    .field-label { margin: 0; }
    Input { background: $background; border: tall $panel; }
    Input:focus { border: tall $primary; }
    #login-button { width: 100%; }
    #login-error { height: auto; min-height: 1; color: $error; }
    #login-note { height: auto; color: $text-muted; }
    #session-line { height: auto; padding: 1 2 0 2; color: $text-muted; }
    #summary { height: auto; padding: 1 2; text-style: bold; color: $text; }
    #toolbar { height: 3; margin: 0 2 1 2; }
    #search { width: 2fr; }
    #status-filter { width: 1fr; min-width: 23; margin-left: 1; }
    #monitor-content { height: 1fr; margin: 0 2; }
    #table-panel { width: 2fr; height: 1fr; }
    #monitors { height: 1fr; background: $background; }
    DataTable > .datatable--header { background: $panel; color: $primary; text-style: bold; }
    DataTable > .datatable--cursor { background: $primary 20%; color: $text; }
    #empty { height: auto; color: $text-muted; padding: 1; }
    #details { width: 1fr; min-width: 30; padding: 0 2; background: $surface; margin-left: 1; }
    #details:focus { outline: solid $primary; }
    #detail-title { height: auto; margin: 1 0; text-style: bold; color: $primary; }
    #detail-body { height: auto; }
    .detail-label { color: $text-muted; height: auto; margin: 1 0; }
    #heartbeat { height: auto; min-height: 1; }
    #heartbeat-key { height: auto; color: $text-muted; margin: 1 0; }
    #connection { height: auto; padding: 1 2; color: $success; }
    #connection.stale { color: $warning; }
    #monitor-content.compact { layout: vertical; overflow-y: auto; }
    #monitor-content.compact #table-panel { width: 100%; height: 1fr; min-height: 4; }
    #monitor-content.compact #details { width: 100%; height: 8; min-height: 4; margin: 1 0 0 0; }
    DashboardScreen.narrow #session-line { height: 1; padding: 0 1; }
    DashboardScreen.narrow #summary { height: 1; padding: 0 1; }
    DashboardScreen.narrow #toolbar { margin: 0 1; }
    DashboardScreen.narrow #monitor-content { margin: 0 1; }
    DashboardScreen.narrow #connection { height: 2; padding: 0 1; }
    #toolbar.compact { layout: vertical; height: 6; }
    #toolbar.compact #search { width: 100%; }
    #toolbar.compact #status-filter { width: 100%; margin: 0; }
    """

    def __init__(
        self, url="http://127.0.0.1:3001", refresh_interval=10, *, client=None
    ):
        super().__init__()
        self.api = client if client is not None else AuroraClient(url)
        self.refresh_interval = refresh_interval
        self.monitors: list[Monitor] = []
        self.session_epoch = 0
        self.login_message = ""
        self.register_theme(
            Theme(
                name="aurora-console",
                primary=PRIMARY,
                secondary="#374151",
                accent=UP,
                background="#0b0f19",
                surface="#111827",
                panel="#1f2937",
                foreground="#f9fafb",
                success=UP,
                warning=PENDING,
                error=DOWN,
                dark=True,
            )
        )
        self.theme = "aurora-console"

    async def on_mount(self):
        await self.push_screen(LoginScreen())

    async def open_dashboard(self):
        self.session_epoch += 1
        self.login_message = ""
        await self.switch_screen(DashboardScreen())

    async def logout(self, message="Sesión cerrada. Ingresa para volver a consultar."):
        self.session_epoch += 1
        self.api.logout()
        self.monitors.clear()
        self.login_message = message
        await self.switch_screen(LoginScreen())

    async def action_quit(self):
        self.session_epoch += 1
        self.monitors.clear()
        await self.api.close()
        self.exit()
