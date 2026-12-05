const { fpgaVerifiedOn } = require("../courseMeta.cjs");
const code = require("./fpga-lab.cjs");

module.exports = {
  id: "fpga",
  title: "FPGA: from neural networks to LLMs",
  verifiedOn: fpgaVerifiedOn,
  sections: [
    {
      title: "Traditional neural networks: proven inference, not general training",
      paragraphs: [
        "A field-programmable gate array (FPGA) configures a circuit rather than just running a different instruction stream. Lookup tables (LUTs) implement logic, flip-flops register state, block RAM (BRAM) holds tiles or FIFOs, and DSP blocks implement arithmetic such as multiply-accumulate (MAC). A fixed-shape quantized CNN can stream pixels through line buffers, convolution, activation and pooling, reusing data on chip and avoiding full intermediate frame writes. More parallel lanes are useful only if the buffers can feed them and the routed design meets timing.",
        "This was not just a lab idea: in 2018 Microsoft reported Project Brainwave serving pretrained DNNs for Bing intelligent search at low batch sizes, using FPGA-based soft processors and a datacenter fabric. FINN is a different kind of evidence: its official toolflow and hardware examples show how to generate streaming datapaths for selected quantized networks. Neither example shows that an FPGA is a better default for training large models or that every model maps well to one.",
      ],
    },
    {
      title: "LLM inference: what research has demonstrated",
      paragraphs: [
        "Prefill can process many prompt positions together, making tiled matrix multiplies and reused weights attractive. Batch-one decode usually performs matrix–vector work, repeatedly reading weights and attending to a growing KV cache; future tokens still depend on the previously generated token. Custom low-bit MACs, fused operators and on-chip buffers can save bandwidth, but fitting an activation vector on chip does not mean the weights or KV cache fit there. For scale, 7 billion weights at 4 bits are about 3.5 GB before metadata. If every token required reading that whole payload from external memory, 10 tokens/s would need about 35 GB/s just for weights. Effective DDR or HBM bandwidth, usable capacity, unsupported operators and host transfers can dominate the result.",
        "FlightLLM (2024) mapped LLaMA2-7B to an HBM-equipped Alveo U280 and kept intermediate decode activations on chip. Hummingbird (2025) reported LLaMA3-8B on embedded FPGA boards including KV260 and ZCU104, using offloading to work around memory limits. These are hardware research demonstrations tied to specific models, precision, memory and workloads, not evidence that FPGAs broadly replace GPUs or dedicated ASICs for LLM serving, or that a small SPI-connected board can run those models. Profile the full request, including host work and fallback, with Day 15's time to first token (TTFT), inter-token latency (ITL), throughput and energy metrics.",
      ],
    },
    {
      title: "Outlook: where reconfigurability might pay off",
      paragraphs: [
        "The most plausible opportunities start with one identifiable bottleneck. A sensor-side FPGA could stream crop, resize or feature extraction with bounded latency, sending a smaller result to the host without running the model. A stable low-batch model could justify a specialized low-bit or structured-sparse datapath if accuracy and effective memory bandwidth hold up. On a server, programmable NIC logic could help move or pack KV data if the link is the bottleneck and the design preserves ordering, isolation and backpressure. These are candidates, not forecasts of adoption or guaranteed wins.",
        "Use an optimized CPU or MCU baseline for a small workload, and test a GPU or NPU supported by your runtime for flexible models or a well-covered graph. Consider FPGA when a measured I/O, latency or precision requirement is still unmet and the workload is stable enough to justify RTL, place-and-route, verification, bitstream updates and board cost. At high volume with a stable workload, a fixed-function ASIC may make more sense if its development cost can be justified. Compare equal model quality and service targets, including tail latency, total power and maintenance—not peak MACs.",
      ],
    },
    {
      title: "ESP32 ramp: design a peripheral with a clock",
      paragraphs: [
        "Think of the FPGA as a custom peripheral next to the ESP32. A clocked state machine is closer to an SPI controller than to a FreeRTOS task; several state machines can advance at the same clock edge. A ready/valid FIFO is like a DMA ring in that ownership changes on a handshake, with a key difference: in RTL, the producer must hold data stable while valid is high and ready is low. Think in clock cycles, pipeline latency (cycles to the result) and initiation interval (cycles between accepted inputs), not in C statement order or ISR timing.",
        "Start with Verilog or SystemVerilog simulation: a counter, then the signed dot product below with reset and backpressure. Next synthesize for an available board, set clock and pin constraints, and check LUT/DSP/BRAM usage and post-route timing before trusting a clock rate. Treat SPI and the compute clock as separate domains unless their relationship is constrained; use a proper domain-crossing handshake or async FIFO. Keep the ESP32 responsible for sensor ownership, protocol checks, timeouts and fallback; keep any LLM and request scheduling on a capable edge host.",
      ],
    },
  ],
  exercise: {
    title: "Hands-on: can one INT8 dot product beat the trip over SPI?",
    steps: [
      "No board required. Run the Python 3 reference below. This is a raw sum of four signed INT8 products: no scale, bias, saturation or requantization. Verify 0, 19, −1274 and the worst positive sum 65536. A general four-term accumulator needs at least 18 signed bits; return a sign-extended 32-bit result.",
      "Next, simulate an RTL block that accepts four samples per request with the first weight set. Compare a reused single MAC with a parallel implementation. Drive consecutive requests, stall the output and reset with a request pending. Check that results match the reference, stay stable during a stall, and are neither dropped nor duplicated except when reset discards the in-flight request. Repeat with all four weights set to −128 to check accumulator width. Record cycles to first output and cycles between inputs with no stalls.",
      "Estimate two sequential single-bit SPI transfers at 10 MHz: an 8-byte request (16-bit sequence, opcode, reserved byte, four INT8 samples) and an 8-byte reply (echoed sequence, status, reserved byte, signed INT32 sum), with multibyte fields little-endian. The wire-only floor is 12.8 µs. If a local dot product took 5 µs, single-request offload would already lose, even with zero FPGA compute time. The floor excludes chip-select gaps, driver and queue time, waiting for the result, and computation; simulated cycles do not measure those costs or prove a board clock frequency.",
      "Optional board check: confirm compatible I/O voltages and common ground. Start with the ESP32 as SPI master in polling mode and allow one request in flight. Once the FPGA has latched a stable reply, assert a READY GPIO from its free-running clock, not the idle SPI clock. The ESP32 then clocks the reply out and checks the echoed sequence and status. On timeout, use the local result; drain and discard a late reply or reset the peripheral if it remains stuck before allowing another offload.",
      "Over repeated identical vectors, compare CPU-only and end-to-end offload p50/p95, counting transfers and fallback. If one dot product per transfer loses, use the target's ESP-IDF guide to try batching with queued/DMA transfers, or let the FPGA consume the sensor stream directly and return only summaries. Keep the CPU path if neither wins.",
    ],
    code,
  },
  references: [
    ["Microsoft Research: Project Brainwave in production", "https://www.microsoft.com/en-us/research/publication/serving-dnns-real-time-datacenter-scale-project-brainwave/"],
    ["AMD Research: FINN quantized dataflow toolchain", "https://xilinx.github.io/finn/"],
    ["FlightLLM original paper", "https://arxiv.org/abs/2401.03868"],
    ["Hummingbird original preprint", "https://arxiv.org/abs/2507.03308"],
    ["Icarus Verilog: simulator quickstart", "https://steveicarus.github.io/iverilog/usage/getting_started.html"],
    ["Espressif: ESP-IDF SPI master and DMA", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/spi_master.html"],
  ],
};
