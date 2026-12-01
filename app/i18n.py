"""Lightweight backend localization (es | en).

The Web dashboard language is stored per-user (users.language), while the
system-wide default language (settings['language']) is used by public
status pages and by notifications sent from the scheduler.
"""
from typing import Dict

SUPPORTED_LANGS = ("es", "en")
DEFAULT_LANGUAGE = "es"

MESSAGES: Dict[str, Dict[str, str]] = {
    "es": {
        "service_up_title": "SERVICIO ACTIVO 🟢",
        "service_down_title": "SERVICIO CAÍDO 🔴",
        "test_title": "NOTIFICACIÓN DE PRUEBA",
        "test_msg": "[PRUEBA] ¡Todo funciona correctamente!",
        "service": "Servicio",
        "target": "Objetivo",
        "status": "Estado",
        "up": "ACTIVO",
        "down": "CAÍDO",
        "response_time": "Tiempo de respuesta",
        "details": "Detalles",
        "time": "Hora",
        "none": "N/D",
        "footer": "Monitor Uptime Aurora",
        "app_footer": "Sistema de monitoreo Uptime Aurora",
        "is_up": "está ACTIVO",
        "is_down": "está CAÍDO",
        "ssl_expiring_title": "SSL POR EXPIRAR ⚠️",
        "ssl_expired_title": "CERTIFICADO SSL EXPIRADO 🔴",
    },
    "en": {
        "service_up_title": "SERVICE UP 🟢",
        "service_down_title": "SERVICE DOWN 🔴",
        "test_title": "TEST NOTIFICATION",
        "test_msg": "[TEST] Everything is working properly!",
        "service": "Service",
        "target": "Target",
        "status": "Status",
        "up": "UP",
        "down": "DOWN",
        "response_time": "Response Time",
        "details": "Details",
        "time": "Time",
        "none": "N/A",
        "footer": "Uptime Aurora Monitor",
        "app_footer": "Uptime Aurora Monitoring System",
        "is_up": "is UP",
        "is_down": "is DOWN",
        "ssl_expiring_title": "SSL EXPIRING ⚠️",
        "ssl_expired_title": "SSL CERTIFICATE EXPIRED 🔴",
    },
}


def normalize_language(lang: str) -> str:
    """Return a supported language code, falling back to DEFAULT_LANGUAGE."""
    if not lang:
        return DEFAULT_LANGUAGE
    lang = str(lang).strip().lower()
    return lang if lang in SUPPORTED_LANGS else DEFAULT_LANGUAGE


def tr(lang: str, key: str, **fmt) -> str:
    """Translate a message key for the given language."""
    lang = normalize_language(lang)
    value = MESSAGES[lang].get(key)
    if value is None:
        value = MESSAGES[DEFAULT_LANGUAGE].get(key, key)
    if fmt:
        try:
            value = value.format(**fmt)
        except (KeyError, IndexError):
            pass
    return value


async def get_default_language(db) -> str:
    """Resolve the system-wide default language from the settings table."""
    from app.models.setting import Setting

    setting = await db.get(Setting, "language")
    return normalize_language(setting.value if setting else None)
