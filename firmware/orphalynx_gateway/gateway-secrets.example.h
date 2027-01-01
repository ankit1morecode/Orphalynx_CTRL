#pragma once

constexpr char WIFI_SSID[] = "YOUR_WIFI_NAME";
constexpr char WIFI_PASSWORD[] = "YOUR_WIFI_PASSWORD";
constexpr char NTP_SERVER[] = "pool.ntp.org";

constexpr char MQTT_HOST[] = "broker-host-or-ip";
constexpr unsigned int MQTT_PORT = 8883;
constexpr char MQTT_USERNAME[] = "orx-gateway";
constexpr char MQTT_PASSWORD[] = "your-broker-publisher-password";
constexpr char MQTT_ROOT_CA[] = R"MQTT_CA(
-----BEGIN CERTIFICATE-----
Paste the broker CA certificate here.
-----END CERTIFICATE-----
)MQTT_CA";
