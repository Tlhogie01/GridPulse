"""Read configured Modbus TCP registers once. No device writes or data upload."""
import argparse
import json
import math
import socket
import struct
from datetime import datetime, timezone


def receive(sock, size):
    chunks = b""
    while len(chunks) < size:
        data = sock.recv(size - len(chunks))
        if not data:
            raise ConnectionError("Gateway closed the connection")
        chunks += data
    return chunks


def read_registers(sock, unit, function, address, count, transaction):
    if function not in (3, 4) or not 0 <= address <= 65535 or not 1 <= count <= 2 or address + count > 65536:
        raise ValueError("Invalid read configuration")
    request = struct.pack(">HHHBBHH", transaction, 0, 6, unit, function, address, count)
    sock.sendall(request)
    tid, protocol, length, reply_unit = struct.unpack(">HHHB", receive(sock, 7))
    if tid != transaction or protocol != 0 or reply_unit != unit or not 2 <= length <= 254:
        raise ValueError("Invalid Modbus response header")
    payload = receive(sock, length - 1)
    if payload[0] == (function | 0x80):
        raise ValueError("Modbus device returned exception " + str(payload[1]))
    if payload[0] != function or payload[1] != count * 2 or len(payload) != 2 + count * 2:
        raise ValueError("Invalid Modbus response")
    return payload[2:]


def read_point(sock, unit, point, transaction):
    encoding = point["encoding"]
    size = {"uint16": 1, "int16": 1, "float32": 2}[encoding]
    raw = read_registers(sock, unit, point["function"], point["address"], size, transaction)
    if point.get("word_order", "big") == "little" and size == 2:
        raw = raw[2:] + raw[:2]
    value = struct.unpack({"uint16": ">H", "int16": ">h", "float32": ">f"}[encoding], raw)[0]
    value = value * point.get("scale", 1) + point.get("offset", 0)
    if not math.isfinite(value):
        raise ValueError("Non-finite sensor value")
    return round(value, 3)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("config", help="JSON configuration from the verified device register map")
    args = parser.parse_args()
    with open(args.config, encoding="utf-8") as file:
        config = json.load(file)
    if not config.get("verified_register_map"):
        raise ValueError("Register mapping must be verified before use")
    if not 1 <= config["unit_id"] <= 247:
        raise ValueError("Unit ID must be 1–247")
    with socket.create_connection((config["host"], config.get("port", 502)), timeout=5) as sock:
        sock.settimeout(5)
        loading = read_point(sock, config["unit_id"], config["loading"], 1)
        temperature = read_point(sock, config["unit_id"], config["oil_temperature"], 2)
    if not 0 <= loading <= 99999.999 or not -273.15 <= temperature <= 999.999:
        raise ValueError("Reading outside supported range; check mapping and scale")
    print(json.dumps({"asset": config["asset"], "observed": datetime.now(timezone.utc).isoformat(),
                      "load": loading, "temp": temperature, "source": "modbus-probe"}))


if __name__ == "__main__":
    main()

