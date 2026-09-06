import pytest
from app.models.notification import Notification, NotificationType
from app.services.notifier import NotifierService

@pytest.mark.asyncio
async def test_notifier_dummy_webhook():
    notif = Notification(
        name="Test Webhook",
        type=NotificationType.WEBHOOK,
        config='{"url": "http://127.0.0.1:59999/test-webhook"}',
        active=True
    )
    result = await NotifierService.test_notification(notif)
    assert "success" in result
    assert "message" in result

@pytest.mark.asyncio
async def test_telegram_get_updates_handler():
    # Test telegram updates handler with dummy token
    res = await NotifierService.get_telegram_updates("invalid_token_12345")
    assert "success" in res
    assert "chats" in res
    assert isinstance(res["chats"], list)

@pytest.mark.asyncio
async def test_telegram_send_alert_structure():
    notif = Notification(
        name="Telegram Test",
        type=NotificationType.TELEGRAM,
        config='{"bot_token": "12345:fake_token", "chat_id": "999999", "message_thread_id": 1}',
        active=True
    )
    res = await NotifierService.test_notification(notif)
    assert "success" in res
    assert "message" in res

@pytest.mark.asyncio
async def test_mqtt_missing_config():
    notif = Notification(
        name="MQTT Missing",
        type=NotificationType.MQTT,
        config='{"host": "broker.example.com"}',
        active=True
    )
    res = await NotifierService.test_notification(notif)
    assert res["success"] is False
    assert "topic" in res["message"]

@pytest.mark.asyncio
async def test_mqtt_connection_error_handled():
    notif = Notification(
        name="MQTT Test",
        type=NotificationType.MQTT,
        config='{"host": "127.0.0.1", "port": 59998, "topic": "ua/test", "qos": 0}',
        active=True
    )
    res = await NotifierService.test_notification(notif)
    assert res["success"] is False
    assert "MQTT" in res["message"]
