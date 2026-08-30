# 🤖 Integración Telegram — Guía Paso a Paso

## 1. Crear el bot

1. En Telegram, abre **@BotFather**.
2. `/newbot` → elige nombre y username (debe terminar en `bot`).
3. BotFather te entrega el **Bot Token**:

```
123456789:AAH...XYZ
```

## 2. Configurar el canal en Uptime Aurora

1. Dashboard → **Notification Channels** → **+ Add Channel**.
2. Tipo: **Telegram Bot**.
3. Nombre: por ejemplo `Telegram Alerts`.
4. Pega el **Bot Token**.
5. **Chat ID**: haz clic en **Auto-detect Chat ID**:

   - Antes debes haber **abierto tu bot en Telegram y pulsado START**
     (o escribirle `/start` / un mensaje) desde el chat o grupo que quieras
     usar.
   - El sistema llama a `getUpdates` y te muestra los chats detectados;
     **haz clic en el que quieras** y rellena el campo por ti.
   - Ejemplos de Chat ID: `-100123456789` (supergrupo/canal), `987654321`
     (chat privado), `@mi_canal` (canal público).

6. *(Opcional)* **Message Thread ID**: si el bot envía a un **topic de un
   foro/supergrupo**, indica aquí el id numérico del hilo.

7. **Save Channel** → botón **Test** para recibir el mensaje de prueba.

## 3. Solución de problemas

| síntoma | causa | solución |
|---|---|---|
| `Triggered by` vacío / sin chats en Auto-detect | `getUpdates` solo trae mensajes recientes | envía `/start` al bot y reintenta |
| `Chat not found` al enviar | el bot no es miembro del chat | añade el bot al grupo/canal y reintenta |
| `Unauthorized` al auto-detect | token inválido | regenerate el token en BotFather |
| Mensajes sin llegar en canales | los canales públicos requieren que el bot sea admin con permiso de publicación | haz admin al bot |

## 4. Notas técnicas

- Endpoint de detección: `GET /api/notifications/telegram/get-updates?bot_token=...` (protegido por JWT).
- Payload de envío: `POST https://api.telegram.org/bot<token>/sendMessage` con
  `{chat_id, text, parse_mode:"HTML", message_thread_id?}`.
- El mensaje usa HTML: `<b>`, `<code>`; los emojis 🟢/🔴 marcan el estado.
- Si usas **canales con notificaciones silenciadas**, configura en Telegram
  las notificaciones del bot como normales.