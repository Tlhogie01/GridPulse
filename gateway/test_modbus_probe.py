import socket
import struct
import threading
import unittest
from modbus_probe import read_point, read_registers


class ProbeTest(unittest.TestCase):
    def test_reads_scaled_signed_temperature(self):
        client, server = socket.socketpair()
        def respond():
            with server:
                request = server.recv(12)
                transaction, protocol, _, unit, function, address, count = struct.unpack(">HHHBBHH", request)
                self.assertEqual((protocol, unit, function, address, count), (0, 1, 3, 7, 1))
                server.sendall(struct.pack(">HHHBBBH", transaction, 0, 5, unit, function, 2, 0xFF9C))
        worker = threading.Thread(target=respond)
        worker.start()
        with client:
            self.assertEqual(read_point(client, 1, {"function": 3, "address": 7, "encoding": "int16", "scale": 0.1}, 42), -10)
        worker.join()

    def test_rejects_invalid_function(self):
        with self.assertRaises(ValueError):
            read_registers(None, 1, 6, 0, 1, 1)


if __name__ == "__main__":
    unittest.main()

