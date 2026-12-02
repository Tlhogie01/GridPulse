# Preparing a Modbus gateway

This read-only probe checks a Modbus TCP-to-RTU gateway and produces a single JSON reading for inspection. It does not upload readings to GridPulse, continuously poll, or control equipment.

Do not use the example addresses on equipment. They are placeholders. Obtain the ITM 505 register map for the installed firmware and configuration, verify that loading and oil temperature are exposed, and configure zero-based addresses, function codes, encoding, word order, units and scale with the supplier. The monitor supports Modbus RTU over RS-485. A compatible gateway and a suitably isolated network are required.

Copy the example to a local configuration file, fill in the verified values and set verified_register_map to true. Run `.\.venv\Scripts\python.exe gateway/modbus_probe.py path-to-config.json` from the project root. The observation time is the gateway computer's clock, not necessarily the sensor sampling time.

Modbus TCP provides no authentication or encryption by itself. Keep it on a protected operational network and use an authenticated, encrypted channel for future transmission. Do not expose port 502 to the internet. Commission equipment with the utility and qualified personnel.

GridPulse accepts authenticated sensor readings and excludes simulation readings from operational dashboards and consumer warnings. Before field use, configure a trusted HTTPS deployment, monitoring and alerting, and test with the actual gateway and verified register map.



# Sending measurements

A superuser can create or revoke a gateway under Administration. Create a simulation gateway for tests. Copy its one-time credential into the gateway process environment as GRIDPULSE_GATEWAY_TOKEN. Treat it like a password and never commit it to source control. Each gateway is bound to one transformer. Simulated readings are stored separately and cannot affect operational dashboards, alerts, or consumer warnings.

The endpoint POST /api/sensor/readings requires HTTPS, a Bearer credential, and JSON containing messageId (UUID), observed (UTC timestamp), load (percent of rated capacity), and temp (oil temperature in Celsius). GridPulse rejects timestamps more than ten minutes old or thirty seconds in the future. Retries must reuse the same messageId and identical payload. Reuse with altered data is rejected.

For an HTTPS deployment, generate a local test reading with:
  .\.venv\Scripts\python.exe gateway/send_reading.py --url https://YOUR-GRIDPULSE-HOST --simulate

The program only sends a simulation reading. Its safety depends on provisioning a simulation gateway. Connecting a real monitor requires verified register mappings and a gateway configured to use an operational credential. Do not use simulations as operational data.

The backend requires a trusted HTTPS connection by default. The existing localhost HTTP setup does not accept gateway readings. Production needs HTTPS configured on the backend or a properly configured trusted TLS proxy, plus network restrictions, device credential protection, rate limits, and monitoring. GRIDPULSE_SENSOR_ALLOW_INSECURE is reserved for isolated tests and must never be enabled on a production network.

