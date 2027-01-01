#include <ArduinoMqttClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <esp_timer.h>
#include <time.h>
#include "gateway-secrets.h"

namespace {
constexpr char deviceId[] = "GW-01";
constexpr char topic[] = "orx/nodes/GW-01/telemetry";
constexpr uint32_t heartbeatMs = 10000;
constexpr uint32_t retryMs = 5000;
constexpr time_t earliestClock = 1704067200;  // January 2024, before any deployment.

WiFiClientSecure transport;
MqttClient mqtt(transport);
bool wifiReady = false;
uint32_t lastConnectAttempt = 0;
uint32_t lastHeartbeat = 0;

void publishReading(time_t now) {
  struct tm utc;
  char timestamp[21];
  if (!gmtime_r(&now, &utc) || !strftime(timestamp, sizeof(timestamp), "%Y-%m-%dT%H:%M:%SZ", &utc)) {
    return;
  }

  char payload[256];
  const auto heap = static_cast<unsigned long>(ESP.getFreeHeap());
  const auto uptime = static_cast<unsigned long long>(esp_timer_get_time() / 1000);
  const int length = snprintf(
    payload, sizeof(payload),
    "{\"version\":1,\"deviceId\":\"%s\",\"observedAt\":\"%s\","
    "\"cpuPercent\":null,\"freeHeapBytes\":%lu,\"uptimeMs\":%llu,\"packetLossPercent\":null}",
    deviceId, timestamp, heap, uptime
  );
  if (length < 0 || static_cast<size_t>(length) >= sizeof(payload)) return;

  if (!mqtt.beginMessage(topic, static_cast<unsigned long>(length), false, 1)) {
    Serial.println("Could not start the MQTT message.");
    mqtt.stop();
    return;
  }
  mqtt.write(reinterpret_cast<const uint8_t*>(payload), length);
  if (mqtt.endMessage()) {
    Serial.printf("Published %s at %s, free heap %lu bytes\n", deviceId, timestamp, heap);
  } else {
    Serial.println("MQTT publish failed. Reconnecting.");
    mqtt.stop();
  }
}
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  transport.setCACert(MQTT_ROOT_CA);
  transport.setHandshakeTimeout(5);
  mqtt.setId(deviceId);
  mqtt.setUsernamePassword(MQTT_USERNAME, MQTT_PASSWORD);
  mqtt.setKeepAliveInterval(15000);
  mqtt.setConnectionTimeout(6000);
  Serial.println("Connecting to Wi-Fi. Set the Wi-Fi values in gateway-secrets.h.");
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    if (wifiReady) {
      Serial.println("Wi-Fi disconnected.");
      mqtt.stop();
      wifiReady = false;
    }
    delay(50);
    return;
  }

  const uint32_t clockMs = millis();
  if (!wifiReady) {
    wifiReady = true;
    Serial.print("ESP32 Wi-Fi IP: ");
    Serial.println(WiFi.localIP());
    configTime(0, 0, NTP_SERVER);
    Serial.println("Waiting for UTC time sync.");
    lastConnectAttempt = clockMs - retryMs;
  }

  const time_t utcNow = time(nullptr);
  if (utcNow < earliestClock) {
    delay(50);
    return;
  }

  if (!mqtt.connected()) {
    if (clockMs - lastConnectAttempt < retryMs) {
      delay(20);
      return;
    }
    lastConnectAttempt = clockMs;
    if (!mqtt.connect(MQTT_HOST, MQTT_PORT)) {
      Serial.printf("MQTT TLS connection failed (code %d). Check broker reachability, CA, time and credentials.\n", mqtt.connectError());
      return;
    }
    Serial.println("Connected to Mosquitto over TLS.");
    lastHeartbeat = clockMs - heartbeatMs;
  }

  mqtt.poll();
  if (mqtt.connected() && clockMs - lastHeartbeat >= heartbeatMs) {
    lastHeartbeat = clockMs;
    publishReading(utcNow);
  }
  delay(20);
}
