module.exports = `weights = (3, -2, 1, -4)

def dot4(x, w):
    assert len(x) == len(w) == 4
    assert all(-128 <= v <= 127 for v in (*x, *w))
    return sum(a * b for a, b in zip(x, w))

vectors = [
    ((0, 0, 0, 0), weights, 0),
    ((5, -3, 2, 1), weights, 19),
    ((-128, 127, -128, 127), weights, -1274),
    ((-128,) * 4, (-128,) * 4, 65536),
]
for x, w, expected in vectors:
    assert dot4(x, w) == expected

request_bytes, reply_bytes, spi_hz = 8, 8, 10_000_000
wire_us = (request_bytes + reply_bytes) * 8 / spi_hz * 1_000_000
print(f"{wire_us:.1f} us")`;
